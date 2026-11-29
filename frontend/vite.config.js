import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // GitHub Pages serves the site from /<repo>/; set VITE_BASE for that build (see .github/workflows/pages.yml).
  base: process.env.VITE_BASE || "/",
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Forward API calls to FastAPI so the browser sees one origin (no CORS setup needed in dev).
    proxy: { "/api": { target: process.env.VITE_PROXY_TARGET || "http://localhost:8000", changeOrigin: true } },
  },
  test: { env: { VITE_USE_MOCK_API: "true" } },
});
