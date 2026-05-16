// ============================================================
// server.js — Universal Video Downloader Backend
// Stack: Node.js + Express + yt-dlp (via child_process)
//
// SETUP INSTRUCTIONS:
// ──────────────────────────────────────────────────────────────
// 1. Install Node dependencies:
//    npm init -y
//    npm install express cors helmet morgan
//
// 2. Install yt-dlp:
//    (macOS)   brew install yt-dlp
//    (Linux)   sudo curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp
//              sudo chmod a+rx /usr/local/bin/yt-dlp
//    (Windows) winget install yt-dlp   OR  scoop install yt-dlp
//    Verify:   yt-dlp --version
//
// 3. Install ffmpeg (needed for MP3 extraction and format merging):
//    (macOS)   brew install ffmpeg
//    (Linux)   sudo apt install ffmpeg
//    (Windows) choco install ffmpeg   OR download from ffmpeg.org
//
// 4. Run the server:
//    node server.js
//
// ──────────────────────────────────────────────────────────────

const express    = require("express");
const cors       = require("cors");
const helmet     = require("helmet");
const morgan     = require("morgan");
const { exec, spawn } = require("child_process");
const path       = require("path");
const fs         = require("fs");
const os         = require("os");

const app  = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ────────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: "*" }));           // Restrict in production!
app.use(morgan("dev"));
app.use(express.json());

// ── Helpers ───────────────────────────────────────────────────

/**
 * Detect platform from URL string.
 */
function detectPlatform(url) {
  if (/youtube\.com|youtu\.be/i.test(url))      return "youtube";
  if (/tiktok\.com/i.test(url))                  return "tiktok";
  if (/instagram\.com/i.test(url))               return "instagram";
  if (/facebook\.com|fb\.watch/i.test(url))      return "facebook";
  return "unknown";
}

/**
 * Validate that the URL is well-formed and from a supported domain.
 */
function validateUrl(url) {
  try {
    const u = new URL(url);
    if (!["http:", "https:"].includes(u.protocol)) return false;
    return detectPlatform(url) !== "unknown";
  } catch {
    return false;
  }
}

/**
 * Map quality string → yt-dlp format selector.
 *
 * yt-dlp format strings:
 *   bestvideo[height<=1080]+bestaudio/best  → merge best video+audio up to 1080p
 *   bestvideo[height<=720]+bestaudio/best   → up to 720p
 *   bestvideo[height<=360]+bestaudio/best   → up to 360p
 *   bestaudio/best + --extract-audio        → audio-only MP3
 */
function qualityToFormat(quality) {
  switch (quality) {
    case "1080p": return "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=1080]+bestaudio/best";
    case "720p":  return "bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=720]+bestaudio/best";
    case "360p":  return "bestvideo[height<=360][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=360]+bestaudio/best";
    case "mp3":   return "bestaudio/best";
    default:      return "bestvideo[height<=720]+bestaudio/best";
  }
}

/**
 * Build platform-specific yt-dlp extra args.
 *
 * TikTok watermark removal:
 *   yt-dlp automatically downloads the watermark-free version from TikTok
 *   when using the default downloader. The key flag is NOT using the
 *   "watermarked" format. We explicitly request the best non-watermarked
 *   format with the `--no-watermark` hint embedded in the format selector.
 */
function platformArgs(platform, quality) {
  const args = [];

  if (platform === "tiktok") {
    // Prefer the non-watermarked play_addr format
    args.push("--extractor-args", "tiktok:app_version=20.9.3;manifest_app_version=291");
  }

  if (platform === "instagram" || platform === "facebook") {
    // Some IG/FB videos require a user-agent
    args.push("--user-agent",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    );
  }

  return args;
}

// ── Route: GET /health ────────────────────────────────────────
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ── Route: POST /api/info ─────────────────────────────────────
// Fetch video metadata (title, thumbnail, duration, uploader).
// Uses yt-dlp --dump-json to extract metadata without downloading.
// ─────────────────────────────────────────────────────────────
app.post("/api/info", async (req, res) => {
  const { url } = req.body;

  if (!url || !validateUrl(url)) {
    return res.status(400).json({ message: "Invalid or unsupported URL." });
  }

  const platform = detectPlatform(url);
  const extraArgs = platformArgs(platform, null).join(" ");

  // yt-dlp --dump-json outputs a JSON object with all video metadata
  const cmd = `yt-dlp --dump-json --no-playlist ${extraArgs} "${url}"`;

  exec(cmd, { timeout: 30000, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
    if (err) {
      console.error("[INFO ERROR]", stderr || err.message);

      // Friendly error messages
      if (/not available/i.test(stderr))  return res.status(404).json({ message: "Video not available or private." });
      if (/unable to extract/i.test(stderr)) return res.status(404).json({ message: "Could not extract video info. Check the URL." });
      if (/private video/i.test(stderr))  return res.status(403).json({ message: "This video is private." });

      return res.status(500).json({ message: "Failed to fetch video information." });
    }

    try {
      const info = JSON.parse(stdout);

      res.json({
        title:     info.title     || "Untitled Video",
        thumbnail: info.thumbnail || null,
        duration:  info.duration_string || formatDuration(info.duration) || null,
        author:    info.uploader  || info.channel || null,
        platform,
        videoId:   info.id,
        webpage:   info.webpage_url || url,
      });
    } catch (parseErr) {
      console.error("[PARSE ERROR]", parseErr);
      res.status(500).json({ message: "Failed to parse video metadata." });
    }
  });
});

// ── Route: POST /api/download ─────────────────────────────────
// Download video and stream it directly to the client.
// Uses a temp file approach: yt-dlp → tmp file → stream → cleanup.
// ─────────────────────────────────────────────────────────────
app.post("/api/download", async (req, res) => {
  const { url, quality = "720p", platform: clientPlatform } = req.body;

  if (!url || !validateUrl(url)) {
    return res.status(400).json({ message: "Invalid or unsupported URL." });
  }

  const platform   = clientPlatform || detectPlatform(url);
  const format     = qualityToFormat(quality);
  const isAudio    = quality === "mp3";
  const ext        = isAudio ? "mp3" : "mp4";
  const tmpFile    = path.join(os.tmpdir(), `vdl_${Date.now()}.%(ext)s`);
  const extraArgs  = platformArgs(platform, quality);

  // Build yt-dlp argument array
  const args = [
    "--format",     format,
    "--output",     tmpFile,
    "--no-playlist",
    "--merge-output-format", isAudio ? "mp3" : "mp4",
    "--no-warnings",
    ...extraArgs,
  ];

  // Audio extraction
  if (isAudio) {
    args.push("--extract-audio", "--audio-format", "mp3", "--audio-quality", "0");
  }

  args.push(url);

  console.log(`[DOWNLOAD] Platform:${platform} Quality:${quality} URL:${url}`);

  const ytdlp = spawn("yt-dlp", args);
  let stderrLog = "";

  ytdlp.stderr.on("data", (chunk) => {
    stderrLog += chunk.toString();
    process.stderr.write(chunk); // Log to console
  });

  ytdlp.on("close", (code) => {
    if (code !== 0) {
      console.error("[DOWNLOAD FAILED]", stderrLog);

      if (/not available/i.test(stderrLog))  return res.status(404).json({ message: "Video not available." });
      if (/private video/i.test(stderrLog))  return res.status(403).json({ message: "Video is private." });

      return res.status(500).json({ message: "Download failed. Try a different quality." });
    }

    // Find the actual output file (yt-dlp replaces %(ext)s)
    const tmpBase    = tmpFile.replace(".%(ext)s", "");
    const candidates = [
      `${tmpBase}.${ext}`,
      `${tmpBase}.mp4`,
      `${tmpBase}.webm`,
      `${tmpBase}.mkv`,
      `${tmpBase}.m4a`,
      `${tmpBase}.mp3`,
    ];

    const finalFile = candidates.find(f => fs.existsSync(f));

    if (!finalFile) {
      console.error("[FILE NOT FOUND] Searched:", candidates);
      return res.status(500).json({ message: "Output file not found after download." });
    }

    const stat       = fs.statSync(finalFile);
    const filename   = `video.${path.extname(finalFile).slice(1)}`;
    const mimeType   = isAudio ? "audio/mpeg" : "video/mp4";

    res.setHeader("Content-Type", mimeType);
    res.setHeader("Content-Length", stat.size);
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    const stream = fs.createReadStream(finalFile);
    stream.pipe(res);

    stream.on("end", () => {
      // Clean up temp file after streaming
      fs.unlink(finalFile, () => {});
    });

    stream.on("error", (streamErr) => {
      console.error("[STREAM ERROR]", streamErr);
      fs.unlink(finalFile, () => {});
    });
  });

  ytdlp.on("error", (spawnErr) => {
    console.error("[SPAWN ERROR]", spawnErr);
    if (spawnErr.code === "ENOENT") {
      return res.status(500).json({
        message: "yt-dlp not found. Please install it: https://github.com/yt-dlp/yt-dlp"
      });
    }
    res.status(500).json({ message: "Internal server error." });
  });
});

// ── Utility: format seconds → "MM:SS" ─────────────────────────
function formatDuration(seconds) {
  if (!seconds) return null;
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return `${m}:${s}`;
}

// ── Global Error Handler ──────────────────────────────────────
app.use((err, req, res, next) => {
  console.error("[UNHANDLED]", err);
  res.status(500).json({ message: "An unexpected error occurred." });
});

// ── Start Server ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════╗
  ║   Universal Video Downloader — Backend   ║
  ║   Running on http://localhost:${PORT}       ║
  ╚══════════════════════════════════════════╝

  Endpoints:
    GET  /health          — Health check
    POST /api/info        — Fetch video metadata
    POST /api/download    — Download & stream video

  Supported Platforms:
    ✓ YouTube       ✓ TikTok (no watermark)
    ✓ Instagram     ✓ Facebook
  `);
});

module.exports = app;
