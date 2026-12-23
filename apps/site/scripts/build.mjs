// npm run build [-- --mode cloudflare]
//   1. vite build                              -> dist/        (the browser bundle + index.html shell)
//   2. vite build --ssr src/entry-server.jsx   -> dist-ssr/    (the same app for node)
//   3. node scripts/prerender.mjs              -> dist/*.html, sitemap.xml, robots.txt, llms.txt, ...
// Extra arguments (like --mode cloudflare) go to both vite builds, so they see the same .env files.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const vite = join(dirname(createRequire(import.meta.url).resolve("vite/package.json")), "bin", "vite.js");
const extra = process.argv.slice(2);

const run = (args) => {
  const r = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
run([vite, "build", ...extra]);
run([vite, "build", "--ssr", "src/entry-server.jsx", "--outDir", "dist-ssr", ...extra]);
run([join(root, "scripts", "prerender.mjs")]);
