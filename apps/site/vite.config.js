import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The marketing site for looq store. Static, except the /signup page, which calls the platform API (VITE_API_URL).
// `npm run build` makes the browser bundle, then a server bundle (src/entry-server.jsx, --ssr) that scripts/prerender.mjs
// uses to write a static HTML file for every route, so crawlers and AI answer engines get the full page without running JavaScript.
const vendor = (id) => {
  if (!id.includes("node_modules")) return undefined;
  if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "vendor-react";
  if (/node_modules\/(motion|motion-dom|motion-utils|framer-motion)\//.test(id)) return "vendor-motion";
  if (/node_modules\/@phosphor-icons\//.test(id)) return "vendor-phosphor";
  return undefined;
};

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  server: { port: 5175 },
  ssr: { noExternal: true }, // bundle everything into one file so node never has to resolve motion / phosphor / react itself
  build: { sourcemap: false, rollupOptions: { output: { manualChunks: isSsrBuild ? undefined : vendor } } },
}));
