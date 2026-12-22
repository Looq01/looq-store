import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The marketing site for looq store. Static, except the /signup page, which calls the platform API (VITE_API_URL).
const vendor = (id) => {
  if (!id.includes("node_modules")) return undefined;
  if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "vendor-react";
  if (/node_modules\/(motion|motion-dom|motion-utils|framer-motion)\//.test(id)) return "vendor-motion";
  if (/node_modules\/@phosphor-icons\//.test(id)) return "vendor-phosphor";
  return undefined;
};

export default defineConfig({
  plugins: [react()],
  server: { port: 5175 },
  build: { sourcemap: false, rollupOptions: { output: { manualChunks: vendor } } },
});
