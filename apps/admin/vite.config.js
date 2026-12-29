import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Split node_modules so the app code and the rarely-changing libraries cache separately and no single chunk balloons.
const vendor = (id) => {
  if (!id.includes("node_modules")) return undefined;
  if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run)\//.test(id)) return "vendor-react";
  return "vendor";
};

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: { "/api": { target: "http://localhost:5100", changeOrigin: true } },
  },
  build: { sourcemap: false, chunkSizeWarningLimit: 700, rollupOptions: { output: { manualChunks: vendor } } },
});
