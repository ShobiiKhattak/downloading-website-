// ============================================================
// tailwind.config.js
// ============================================================
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["Syne", "sans-serif"],
        mono:    ["DM Mono", "monospace"],
      },
      borderRadius: {
        "4xl": "2rem",
        "5xl": "2.5rem",
      },
      animation: {
        "fade-up":    "fadeUp 0.5s cubic-bezier(0.16,1,0.3,1)",
        "slide-in":   "slideIn 0.3s cubic-bezier(0.16,1,0.3,1)",
        "pulse-glow": "pulseGlow 2.5s ease-in-out infinite",
        "shimmer":    "shimmer 1.5s linear infinite",
      },
      keyframes: {
        fadeUp:     { from: { opacity: 0, transform: "translateY(24px)" }, to: { opacity: 1, transform: "translateY(0)" } },
        slideIn:    { from: { opacity: 0, transform: "translateX(20px)" }, to: { opacity: 1, transform: "translateX(0)" } },
        pulseGlow:  { "0%,100%": { boxShadow: "0 0 20px rgba(99,102,241,0.3)" }, "50%": { boxShadow: "0 0 40px rgba(139,92,246,0.5)" } },
        shimmer:    { from: { backgroundPosition: "-200% center" }, to: { backgroundPosition: "200% center" } },
      },
    },
  },
  plugins: [],
};


/* ============================================================
   package.json (Frontend — React + Vite)
   ============================================================
   Save as: package.json in your project root

{
  "name": "universal-video-downloader",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev":   "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react":        "^18.3.1",
    "react-dom":    "^18.3.1",
    "lucide-react": "^0.383.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.1",
    "autoprefixer":         "^10.4.20",
    "postcss":              "^8.4.47",
    "tailwindcss":          "^3.4.14",
    "vite":                 "^5.4.8"
  }
}
*/


/* ============================================================
   package.json (Backend — Node.js + Express)
   ============================================================
   Save as: package.json in your /server folder

{
  "name": "video-downloader-server",
  "version": "1.0.0",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "dev":   "nodemon server.js"
  },
  "dependencies": {
    "cors":    "^2.8.5",
    "express": "^4.21.1",
    "helmet":  "^8.0.0",
    "morgan":  "^1.10.0"
  },
  "devDependencies": {
    "nodemon": "^3.1.7"
  }
}
*/


/* ============================================================
   vite.config.js
   ============================================================

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
    },
  },
});
*/


/* ============================================================
   postcss.config.js
   ============================================================

module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
*/


/* ============================================================
   FULL PROJECT STRUCTURE
   ============================================================

   universal-video-downloader/
   ├── client/                   ← React frontend
   │   ├── src/
   │   │   ├── App.jsx           ← VideoDownloader.jsx (rename)
   │   │   └── main.jsx
   │   ├── index.html
   │   ├── package.json
   │   ├── vite.config.js
   │   ├── tailwind.config.js
   │   └── postcss.config.js
   │
   └── server/                   ← Node.js backend
       ├── server.js
       └── package.json

   QUICK START:
   ─────────────────────────────
   Terminal 1 (backend):
     cd server && npm install && node server.js

   Terminal 2 (frontend):
     cd client && npm install && npm run dev

   Then open: http://localhost:3000
   ─────────────────────────────

   PLATFORM NOTES:
   ─────────────────────────────
   YouTube:   Fully supported — all qualities + MP3
   TikTok:    Watermark-free via yt-dlp native extraction
   Instagram: Reels + videos (public only)
   Facebook:  Public videos only

   PRODUCTION DEPLOYMENT:
   ─────────────────────────────
   1. Build frontend:  npm run build  (creates /dist)
   2. Serve /dist from Express (add static middleware)
   3. Deploy server to: Railway / Render / VPS
   4. Set CORS origin to your domain only
   5. Add rate limiting: npm install express-rate-limit
   6. Add Redis queue for heavy load: npm install bull

*/
