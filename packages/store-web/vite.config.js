import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev: /api and /webhooks are proxied to the store server so the browser sees one origin (no CORS needed).
// Prod: build static files and set VITE_STORE_API_URL at build time (see DEPLOY.md).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: "http://localhost:5099", changeOrigin: true },
      "/webhooks": { target: "http://localhost:5099", changeOrigin: true },
    },
  },
  build: { sourcemap: false },
});
