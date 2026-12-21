import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev: /api, /img, /store (Medusa-shaped mirror), /ads.txt and /webhooks are proxied to the store API so the browser sees one origin (no CORS needed).
// Prod: build static files and set VITE_STORE_API_URL at build time (see DEPLOY.md).
const API = process.env.VITE_DEV_API_TARGET || "http://localhost:5099";
const proxy = Object.fromEntries(["/api", "/img", "/store", "/ads.txt", "/webhooks"].map((p) => [p, { target: API, changeOrigin: true }]));

const vendor = (id) => {
  if (!id.includes("node_modules")) return undefined;
  if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "vendor-react";
  if (/node_modules\/(react-router|react-router-dom|@remix-run)\//.test(id)) return "vendor-router";
  if (/node_modules\/(motion|motion-dom|motion-utils|framer-motion)\//.test(id)) return "vendor-motion";
  if (/node_modules\/@phosphor-icons\//.test(id)) return "vendor-phosphor";
  return undefined;
};

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  build: { sourcemap: false, rollupOptions: { output: { manualChunks: vendor } } },
});
