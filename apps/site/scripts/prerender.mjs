// Runs after both vite builds (see build.mjs). Renders every route to static HTML with the server bundle and writes it into dist/,
// plus the crawl files. Cloudflare serves dist/privacy.html at /privacy and dist/blog/x.html at /blog/x, so crawlers (Google's OAuth brand
// check, GPTBot, ClaudeBot, PerplexityBot...) see the full page without running our JavaScript; the React app then takes over in the browser.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const ssrDir = join(root, "dist-ssr");
const entry = join(ssrDir, "entry-server.js");
if (!existsSync(entry)) throw new Error("prerender: dist-ssr/entry-server.js is missing. Run `npm run build`, which builds it first.");

const ssr = await import(pathToFileURL(entry).href);
const shell = readFileSync(join(dist, "index.html"), "utf8");
for (const marker of ['<div id="root"></div>', "<!--head:start-->", "<!--head:end-->"]) {
  if (!shell.includes(marker)) throw new Error(`prerender: ${marker} not found in dist/index.html`);
}

// 1. Blog posts must be well formed: fail the build with a clear list instead of publishing a broken page.
const problems = [];
const slugs = new Set();
for (const p of ssr.POSTS) {
  problems.push(...ssr.validatePost(p));
  if (slugs.has(p.slug)) problems.push(`duplicate slug: ${p.slug}`);
  slugs.add(p.slug);
}
if (problems.length) {
  console.error("prerender: blog posts have problems:\n  - " + problems.join("\n  - "));
  process.exit(1);
}

// 2. One HTML file per route.
const fileFor = (path) => (path === "/" ? "index.html" : `${path.slice(1)}.html`);
// Inline the stylesheet into every page: one less round trip before the first screen can paint.
// Measured on a throttled mobile run, homepage LCP: 1.85s with the link tag, 0.98s inlined. Costs ~14 KB gzip per page.
const cssLink = /<link rel="stylesheet" crossorigin href="([^"]+)">/;
if (!cssLink.test(shell)) throw new Error("prerender: no built stylesheet link in dist/index.html");
const page = shell.replace(cssLink, (_, href) => `<style>${readFileSync(join(dist, href.replace(/^\//, "")), "utf8")}</style>`);

const writePage = (route, file) => {
  const head = ssr.headHtml(ssr.routeHead(route)).trimStart();
  const html = page
    .replace(/<!--head:start-->[\s\S]*<!--head:end-->/, head)
    .replace('<div id="root"></div>', () => `<div id="root">${ssr.render(route.path)}</div>`);
  const out = join(dist, file);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log(`prerendered ${route.path}  ->  dist/${file}  (${(html.length / 1024).toFixed(0)} KB)`);
};
for (const route of ssr.allRoutes()) writePage(route, fileFor(route.path));
// Unknown URLs: wrangler.jsonc has not_found_handling "404-page", so Cloudflare serves this file with a real 404 status (not the home page).
writePage(ssr.resolveRoute("/404"), "404.html");

// 3. Crawl files.
const today = new Date().toISOString().slice(0, 10);
const files = {
  "sitemap.xml": ssr.buildSitemap(today),
  "robots.txt": ssr.buildRobots(),
  "llms.txt": ssr.buildLlms(),
  "llms-full.txt": ssr.buildLlmsFull(),
  "rss.xml": ssr.buildRss(today),
};
for (const [name, text] of Object.entries(files)) {
  writeFileSync(join(dist, name), text);
  console.log(`wrote dist/${name}  (${(text.length / 1024).toFixed(1)} KB)`);
}

rmSync(ssrDir, { recursive: true, force: true });
