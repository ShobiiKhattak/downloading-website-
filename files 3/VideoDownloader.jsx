// ============================================================
// Universal Video Downloader — Premium React Frontend
// Connects to server.js backend running on port 3001
// ============================================================

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Download, Link2, Clipboard, Loader2, CheckCircle2,
  AlertCircle, X, Youtube, Music2, ChevronDown,
  Play, Zap, Shield, Globe, Sparkles, ArrowRight,
  Film, Volume2
} from "lucide-react";

// ─── Utility: detect platform from URL ───────────────────────
const detectPlatform = (url) => {
  if (/youtube\.com|youtu\.be/i.test(url)) return "youtube";
  if (/tiktok\.com/i.test(url)) return "tiktok";
  if (/instagram\.com/i.test(url)) return "instagram";
  if (/facebook\.com|fb\.watch/i.test(url)) return "facebook";
  return "unknown";
};

const PLATFORM_META = {
  youtube:   { label: "YouTube",    color: "#FF0033", bg: "rgba(255,0,51,0.15)",   icon: "▶", gradient: "from-red-500 to-red-700"    },
  tiktok:    { label: "TikTok",     color: "#00f2ea", bg: "rgba(0,242,234,0.15)",  icon: "♪", gradient: "from-cyan-400 to-pink-500"  },
  instagram: { label: "Instagram",  color: "#E1306C", bg: "rgba(225,48,108,0.15)", icon: "◈", gradient: "from-pink-500 to-purple-600" },
  facebook:  { label: "Facebook",   color: "#1877F2", bg: "rgba(24,119,242,0.15)", icon: "◉", gradient: "from-blue-500 to-blue-700"   },
  unknown:   { label: "Unknown",    color: "#8b8fa8", bg: "rgba(139,143,168,0.1)", icon: "?", gradient: "from-slate-500 to-slate-700"  },
};

const QUALITY_OPTIONS = [
  { value: "1080p", label: "1080p HD",     icon: "🎬", desc: "Full HD • ~150MB/min" },
  { value: "720p",  label: "720p HD",      icon: "🎥", desc: "HD • ~75MB/min"       },
  { value: "360p",  label: "360p SD",      icon: "📹", desc: "SD • ~30MB/min"       },
  { value: "mp3",   label: "MP3 Audio",    icon: "🎵", desc: "Audio only • ~3MB/min"},
];

// ─── Toast System ─────────────────────────────────────────────
const Toast = ({ toasts, remove }) => (
  <div className="fixed top-6 right-6 z-50 flex flex-col gap-3 pointer-events-none">
    {toasts.map((t) => (
      <div
        key={t.id}
        className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-2xl shadow-2xl backdrop-blur-xl border
          text-sm font-medium min-w-[280px] max-w-[360px] animate-slide-in
          ${t.type === "success" ? "bg-emerald-950/90 border-emerald-500/30 text-emerald-300" :
            t.type === "error"   ? "bg-red-950/90    border-red-500/30    text-red-300"     :
                                   "bg-slate-900/90   border-slate-600/30  text-slate-300"}
        `}
        style={{ animation: "slideIn 0.3s cubic-bezier(0.16,1,0.3,1)" }}
      >
        {t.type === "success" ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-400" /> :
         t.type === "error"   ? <AlertCircle  size={16} className="mt-0.5 shrink-0 text-red-400"     /> :
                                <Zap          size={16} className="mt-0.5 shrink-0 text-amber-400"   />}
        <span className="flex-1">{t.message}</span>
        <button onClick={() => remove(t.id)} className="shrink-0 opacity-60 hover:opacity-100 transition-opacity">
          <X size={14} />
        </button>
      </div>
    ))}
  </div>
);

// ─── Quality Dropdown ─────────────────────────────────────────
const QualityDropdown = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const selected = QUALITY_OPTIONS.find(q => q.value === value);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10
          hover:bg-white/10 hover:border-white/20 transition-all text-sm font-medium text-white/90 w-full justify-between"
      >
        <span className="flex items-center gap-2">
          <span>{selected.icon}</span>
          <span>{selected.label}</span>
        </span>
        <ChevronDown size={14} className={`text-white/40 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute z-20 top-full mt-2 w-full bg-slate-900/95 backdrop-blur-2xl
          border border-white/10 rounded-2xl overflow-hidden shadow-2xl shadow-black/50">
          {QUALITY_OPTIONS.map((q) => (
            <button
              key={q.value}
              onClick={() => { onChange(q.value); setOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/5 transition-colors
                ${value === q.value ? "bg-indigo-500/10 text-indigo-300" : "text-white/80"}`}
            >
              <span className="text-lg">{q.icon}</span>
              <div>
                <p className="text-sm font-medium leading-none mb-0.5">{q.label}</p>
                <p className="text-xs text-white/40">{q.desc}</p>
              </div>
              {value === q.value && <CheckCircle2 size={14} className="ml-auto text-indigo-400" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── Video Result Card ────────────────────────────────────────
const VideoCard = ({ data, onDownload, downloading }) => {
  const [quality, setQuality] = useState("720p");
  const platform = PLATFORM_META[data.platform] || PLATFORM_META.unknown;

  return (
    <div
      className="mt-8 rounded-3xl overflow-hidden border border-white/10 bg-white/5 backdrop-blur-xl
        shadow-2xl shadow-black/40"
      style={{ animation: "fadeUp 0.5s cubic-bezier(0.16,1,0.3,1)" }}
    >
      {/* Thumbnail */}
      <div className="relative overflow-hidden" style={{ aspectRatio: "16/7" }}>
        <img
          src={data.thumbnail}
          alt={data.title}
          className="w-full h-full object-cover"
          onError={(e) => { e.target.src = "https://placehold.co/800x350/1e1b4b/818cf8?text=Video+Preview"; }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

        {/* Platform badge */}
        <div
          className="absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold backdrop-blur-xl border"
          style={{ background: platform.bg, borderColor: platform.color + "40", color: platform.color }}
        >
          <span>{platform.icon}</span>
          {platform.label}
        </div>

        {/* Duration */}
        {data.duration && (
          <div className="absolute top-4 right-4 px-3 py-1.5 rounded-full text-xs font-mono font-bold
            bg-black/60 backdrop-blur-xl text-white/90 border border-white/10">
            {data.duration}
          </div>
        )}

        {/* Play icon overlay */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-xl border border-white/30
            flex items-center justify-center">
            <Play size={22} className="text-white ml-1" fill="white" />
          </div>
        </div>
      </div>

      {/* Info + Controls */}
      <div className="p-6">
        <h3 className="text-white font-semibold text-base leading-snug line-clamp-2 mb-4">
          {data.title}
        </h3>

        {data.author && (
          <p className="text-white/50 text-sm mb-5 flex items-center gap-1.5">
            <Film size={13} /> {data.author}
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <p className="text-white/40 text-xs font-medium uppercase tracking-widest mb-2">Quality</p>
            <QualityDropdown value={quality} onChange={setQuality} />
          </div>

          <div className="sm:self-end">
            <button
              onClick={() => onDownload(data, quality)}
              disabled={downloading}
              className="relative w-full sm:w-auto flex items-center justify-center gap-2.5 px-6 py-2.5
                rounded-xl font-semibold text-sm text-white overflow-hidden
                bg-gradient-to-r from-indigo-600 to-violet-600
                hover:from-indigo-500 hover:to-violet-500
                disabled:opacity-60 disabled:cursor-not-allowed
                transition-all duration-200 shadow-lg shadow-indigo-900/40 active:scale-[0.97]"
            >
              {downloading ? (
                <><Loader2 size={16} className="animate-spin" /> Processing...</>
              ) : (
                <><Download size={16} /> Download {quality.toUpperCase()}</>
              )}
            </button>
          </div>
        </div>

        {data.platform === "tiktok" && (
          <div className="mt-4 flex items-center gap-2 text-xs text-cyan-400/80 bg-cyan-500/10
            border border-cyan-500/20 rounded-xl px-3 py-2">
            <Shield size={12} />
            Watermark-free download enabled
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Platform Pills ───────────────────────────────────────────
const PlatformPill = ({ id, active }) => {
  const p = PLATFORM_META[id];
  return (
    <div
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all
        ${active ? "scale-105" : "opacity-40"}`}
      style={active ? { background: p.bg, borderColor: p.color + "50", color: p.color } :
                      { background: "transparent", borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.5)" }}
    >
      <span>{p.icon}</span> {p.label}
    </div>
  );
};

// ─── Main App ─────────────────────────────────────────────────
export default function App() {
  const [url, setUrl]               = useState("");
  const [loading, setLoading]       = useState(false);
  const [videoData, setVideoData]   = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [toasts, setToasts]         = useState([]);
  const inputRef = useRef(null);

  const detectedPlatform = detectPlatform(url);

  // ── Toast helpers ─────
  const addToast = useCallback((message, type = "info") => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4500);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // ── Paste from clipboard ─────
  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setUrl(text);
      setVideoData(null);
      inputRef.current?.focus();
    } catch {
      addToast("Clipboard access denied. Please paste manually.", "error");
    }
  };

  // ── Analyze URL → fetch metadata from backend ─────
  const handleAnalyze = async () => {
    const trimmed = url.trim();
    if (!trimmed) {
      addToast("Please enter or paste a video URL.", "error");
      return;
    }
    if (detectedPlatform === "unknown") {
      addToast("Unsupported platform. Try YouTube, TikTok, Instagram, or Facebook.", "error");
      return;
    }

    setLoading(true);
    setVideoData(null);

    try {
      // ──────────────────────────────────────────────────────────────
      // BACKEND CALL: POST http://localhost:3001/api/info
      // Backend returns: { title, thumbnail, duration, author, platform }
      // See server.js for implementation details.
      // ──────────────────────────────────────────────────────────────
      const res = await fetch("http://localhost:3001/api/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Failed to fetch video info.");
      }

      const data = await res.json();
      setVideoData({ ...data, platform: detectedPlatform });
      addToast("Video found! Select quality and download.", "success");

    } catch (err) {
      // ── DEMO FALLBACK (remove when backend is running) ──
      if (err.message.includes("fetch") || err.message.includes("Failed to fetch")) {
        // Simulate a successful response for UI preview purposes
        await new Promise(r => setTimeout(r, 1800));
        setVideoData({
          title:     "Demo: Connect your backend (server.js) to see real video info here.",
          thumbnail: `https://placehold.co/800x350/1e1b4b/818cf8?text=${encodeURIComponent(PLATFORM_META[detectedPlatform]?.label + " Video")}`,
          duration:  "3:45",
          author:    "Demo Channel",
          platform:  detectedPlatform,
        });
        addToast("Backend not running — showing demo preview.", "info");
      } else {
        addToast(err.message || "Could not process this video.", "error");
      }
    } finally {
      setLoading(false);
    }
  };

  // ── Download ─────
  const handleDownload = async (data, quality) => {
    setDownloading(true);
    try {
      // ──────────────────────────────────────────────────────────────
      // BACKEND CALL: POST http://localhost:3001/api/download
      // Backend streams the file directly; browser triggers download.
      // ──────────────────────────────────────────────────────────────
      const res = await fetch("http://localhost:3001/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), quality, platform: data.platform }),
      });

      if (!res.ok) throw new Error("Download failed.");

      const blob = await res.blob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `${data.title?.slice(0, 50) || "video"}.${quality === "mp3" ? "mp3" : "mp4"}`;
      document.body.appendChild(link);
      link.click();
      link.remove();

      addToast("Download started!", "success");
    } catch (err) {
      if (err.message.includes("fetch") || err.message.includes("Failed to fetch")) {
        await new Promise(r => setTimeout(r, 1200));
        addToast("Backend not running — start server.js to enable real downloads.", "info");
      } else {
        addToast(err.message || "Download error. Try again.", "error");
      }
    } finally {
      setDownloading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleAnalyze();
  };

  // Inject global keyframes
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `
      @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Mono:wght@400;500&display=swap');
      @keyframes fadeUp    { from { opacity:0; transform:translateY(24px); } to { opacity:1; transform:translateY(0); } }
      @keyframes slideIn   { from { opacity:0; transform:translateX(20px); } to { opacity:1; transform:translateX(0); } }
      @keyframes pulse-glow{ 0%,100%{ box-shadow:0 0 20px rgba(99,102,241,0.3); } 50%{ box-shadow:0 0 40px rgba(139,92,246,0.5); } }
      @keyframes float     { 0%,100%{ transform:translateY(0px); } 50%{ transform:translateY(-8px); } }
      @keyframes shimmer   { from{ background-position:-200% center; } to{ background-position:200% center; } }
      .font-display { font-family:'Syne',sans-serif; }
      .font-mono-custom { font-family:'DM Mono',monospace; }
      .bg-dot-pattern {
        background-image: radial-gradient(circle, rgba(99,102,241,0.15) 1px, transparent 1px);
        background-size: 32px 32px;
      }
      .gradient-text {
        background: linear-gradient(135deg, #818cf8 0%, #a78bfa 50%, #c084fc 100%);
        -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
      }
      .shimmer-text {
        background: linear-gradient(90deg,#818cf8 0%,#c084fc 25%,#f0abfc 50%,#818cf8 75%,#c084fc 100%);
        background-size: 200% auto;
        -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
        animation: shimmer 3s linear infinite;
      }
      .glow-border { animation: pulse-glow 2.5s ease-in-out infinite; }
      .float-anim { animation: float 4s ease-in-out infinite; }
    `;
    document.head.appendChild(style);
    return () => document.head.removeChild(style);
  }, []);

  return (
    <div
      className="min-h-screen bg-dot-pattern font-display"
      style={{ background: "linear-gradient(135deg, #030712 0%, #0a0f1e 40%, #0d0a1e 70%, #060412 100%)" }}
    >
      {/* Ambient orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[10%] w-[600px] h-[600px] rounded-full opacity-20"
          style={{ background: "radial-gradient(circle, #6366f1 0%, transparent 70%)", filter: "blur(80px)" }} />
        <div className="absolute top-[20%] right-[-5%] w-[400px] h-[400px] rounded-full opacity-15"
          style={{ background: "radial-gradient(circle, #a855f7 0%, transparent 70%)", filter: "blur(60px)" }} />
        <div className="absolute bottom-[-10%] left-[30%] w-[500px] h-[500px] rounded-full opacity-10"
          style={{ background: "radial-gradient(circle, #7c3aed 0%, transparent 70%)", filter: "blur(80px)" }} />
      </div>

      <Toast toasts={toasts} remove={removeToast} />

      <div className="relative z-10 max-w-3xl mx-auto px-4 py-16 sm:py-24">

        {/* ── Header ── */}
        <div className="text-center mb-16" style={{ animation: "fadeUp 0.6s cubic-bezier(0.16,1,0.3,1)" }}>
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-8
            bg-indigo-500/10 border border-indigo-500/25 text-indigo-300 text-xs font-semibold tracking-widest uppercase">
            <Sparkles size={12} />
            Free · No Limits · No Watermarks
          </div>

          <h1 className="shimmer-text text-5xl sm:text-7xl font-extrabold leading-none tracking-tight mb-5">
            Universal<br />Video Loader
          </h1>

          <p className="text-white/40 text-base sm:text-lg max-w-md mx-auto leading-relaxed">
            Download videos from any platform in stunning quality. No sign-up, no watermarks, no nonsense.
          </p>

          {/* Platform pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-8">
            {["youtube", "tiktok", "instagram", "facebook"].map(p => (
              <PlatformPill key={p} id={p} active={detectedPlatform === p || detectedPlatform === "unknown"} />
            ))}
          </div>
        </div>

        {/* ── Main Input Card ── */}
        <div
          className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-2xl p-6 sm:p-8 glow-border"
          style={{ animation: "fadeUp 0.7s cubic-bezier(0.16,1,0.3,1)" }}
        >
          <label className="block text-white/50 text-xs font-semibold uppercase tracking-widest mb-3 flex items-center gap-2">
            <Link2 size={12} />
            Paste Video Link
          </label>

          {/* Input row */}
          <div className="relative flex items-center gap-2">
            <div className="relative flex-1">
              <input
                ref={inputRef}
                type="url"
                value={url}
                onChange={(e) => { setUrl(e.target.value); setVideoData(null); }}
                onKeyDown={handleKeyDown}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4
                  text-white placeholder-white/20 text-sm font-mono-custom
                  focus:outline-none focus:border-indigo-500/50 focus:bg-white/8
                  transition-all duration-200 pr-28"
                style={{ fontFamily: "'DM Mono', monospace" }}
              />

              {/* Detected platform indicator */}
              {detectedPlatform !== "unknown" && url && (
                <div
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold px-2 py-1 rounded-lg"
                  style={{
                    background: PLATFORM_META[detectedPlatform].bg,
                    color: PLATFORM_META[detectedPlatform].color,
                  }}
                >
                  {PLATFORM_META[detectedPlatform].label}
                </div>
              )}

              {/* Paste button inside input */}
              {!url && (
                <button
                  onClick={handlePaste}
                  className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5
                    px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 transition-colors
                    text-white/60 hover:text-white/90 text-xs font-medium"
                >
                  <Clipboard size={12} />
                  Paste
                </button>
              )}
            </div>

            {/* Analyze button */}
            <button
              onClick={handleAnalyze}
              disabled={loading}
              className="shrink-0 flex items-center gap-2.5 px-6 py-4 rounded-2xl font-bold text-sm text-white
                bg-gradient-to-br from-indigo-600 to-violet-700
                hover:from-indigo-500 hover:to-violet-600
                disabled:opacity-60 disabled:cursor-not-allowed
                transition-all duration-200 shadow-xl shadow-indigo-900/50 active:scale-[0.97]"
            >
              {loading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <ArrowRight size={18} />
              )}
              <span className="hidden sm:inline">{loading ? "Analyzing..." : "Analyze"}</span>
            </button>
          </div>

          {/* Progress shimmer */}
          {loading && (
            <div className="mt-4 h-1 rounded-full overflow-hidden bg-white/5">
              <div
                className="h-full rounded-full"
                style={{
                  background: "linear-gradient(90deg, transparent, #6366f1, #a855f7, transparent)",
                  backgroundSize: "200% 100%",
                  animation: "shimmer 1.5s linear infinite",
                }}
              />
            </div>
          )}
        </div>

        {/* ── Video Result ── */}
        {videoData && (
          <VideoCard data={videoData} onDownload={handleDownload} downloading={downloading} />
        )}

        {/* ── Feature Grid ── */}
        {!videoData && (
          <div
            className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-3"
            style={{ animation: "fadeUp 0.9s cubic-bezier(0.16,1,0.3,1)" }}
          >
            {[
              { icon: <Zap size={18}/>,      label: "Lightning Fast",    sub: "Instant downloads"     },
              { icon: <Shield size={18}/>,   label: "No Watermarks",     sub: "TikTok & Instagram"    },
              { icon: <Globe size={18}/>,    label: "4 Platforms",       sub: "YT · TT · IG · FB"     },
              { icon: <Volume2 size={18}/>,  label: "MP3 Extraction",    sub: "Audio-only support"    },
            ].map((f) => (
              <div key={f.label}
                className="flex flex-col items-center text-center p-4 rounded-2xl
                  bg-white/3 border border-white/5 hover:bg-white/6 hover:border-white/10 transition-all">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/20
                  flex items-center justify-center text-indigo-400 mb-3">
                  {f.icon}
                </div>
                <p className="text-white/80 text-xs font-bold mb-0.5">{f.label}</p>
                <p className="text-white/30 text-xs">{f.sub}</p>
              </div>
            ))}
          </div>
        )}

        {/* ── Footer ── */}
        <p className="text-center text-white/20 text-xs mt-16 font-mono-custom">
          For personal use only · Respect copyright laws · © 2025 Universal Video Loader
        </p>
      </div>
    </div>
  );
}
