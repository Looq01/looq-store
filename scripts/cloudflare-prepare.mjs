// Runs after `vite build`, before `wrangler deploy`. No dependencies.
//   node scripts/cloudflare-prepare.mjs <storefront|admin|site>
// 1. drops dist/_redirects (Pages-style SPA rule; the Workers config already does the SPA fallback)
// 2. points the security headers in dist/_headers at your domain (LOOQ_DOMAIN, default looqstore.com)
// 3. lists files over Cloudflare's 25 MiB per-file limit in dist/.assetsignore so the deploy does not fail
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const app = process.argv[2];
if (!["storefront", "admin", "site"].includes(app)) {
  console.error("usage: node scripts/cloudflare-prepare.mjs <storefront|admin|site>");
  process.exit(1);
}
const dist = join("apps", app, "dist");
if (!existsSync(dist)) {
  console.error(`${dist} does not exist: run the build first`);
  process.exit(1);
}
const domain = (process.env.LOOQ_DOMAIN || "looqstore.com").trim();

rmSync(join(dist, "_redirects"), { force: true });

const headers = join(dist, "_headers");
if (existsSync(headers)) {
  let h = readFileSync(headers, "utf8");
  const shops = `https://*.${domain}`;
  if (app === "storefront") {
    // the admin (<shop>-admin.<domain>) may frame the store for the live preview
    h = h.replaceAll("https://admin.example.com", shops);
  } else if (app === "admin") {
    // API is same-origin ('self'); the preview frames the storefront on <shop>.<domain>
    h = h.replaceAll(" https://api.example.com https://shop.example.com", "").replaceAll("frame-src https://shop.example.com", `frame-src ${shops}`);
  }
  writeFileSync(headers, h);
}

const LIMIT = 25 * 1024 * 1024;
const big = [];
const walk = (d) => {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p);
    else if (s.size >= LIMIT) big.push({ rel: "/" + relative(dist, p).split(sep).join("/"), mb: (s.size / 1048576).toFixed(1) });
  }
};
walk(dist);
if (big.length) {
  writeFileSync(join(dist, ".assetsignore"), big.map((b) => b.rel).join("\n") + "\n");
  for (const b of big) console.warn(`! ${b.rel} is ${b.mb} MB, over the 25 MiB limit of Workers static assets: NOT uploaded. Re-encode it smaller or host it in R2.`);
}
console.log(`prepared ${dist}${big.length ? ` (${big.length} oversized file(s) skipped)` : ""}`);
