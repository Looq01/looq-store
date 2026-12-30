/** Per-shop robots.txt and sitemap.xml, built from that shop's real products, categories and owner-written pages. */
import { ok } from "./api.js";
import { esc } from "./html.js";
import { categoryPath, loadShop, PAGE_TITLES, productPath } from "./pages.js";

/** Each page of 60 products is one subrequest; the Workers Free plan allows 50 per request, so the cap is 40 (2,400 products). */
const MAX_PAGES = 40;

const text = (body, status, type, cache) => ({ status, cache, response: new Response(body, { status, headers: { "content-type": `${type}; charset=utf-8` } }) });

export async function robots(ctx) {
  const found = await loadShop(ctx);
  if (found.done?.kind === "noshop") return text("No shop lives at this address.\n", 404, "text/plain", false);
  const sitemap = !ctx.demo && !found.noindex && found.done?.kind !== "closed";
  // Private pages are NOT disallowed: they answer with X-Robots-Tag: noindex, which a crawler can only see if it may fetch them.
  return text(`User-agent: *\nAllow: /\n${sitemap ? `\nSitemap: ${ctx.origin}/sitemap.xml\n` : ""}`, 200, "text/plain", !found.done);
}

const urlset = (urls) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `<url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`)
    .join("\n")}\n</urlset>\n`;

export async function sitemap(ctx) {
  const found = await loadShop(ctx);
  if (found.done?.kind === "noshop") return text("No shop lives at this address.\n", 404, "text/plain", false);
  if (found.done?.kind === "closed" || found.noindex || ctx.demo) return text("This shop is not listed.\n", 404, "text/plain", false);
  const home = { loc: `${ctx.origin}/` };
  // the API is unreachable: a valid one-entry sitemap, never an error and never cached
  if (found.done) return text(urlset([home]), 200, "application/xml", false);

  const products = [];
  const categories = new Set();
  let cursor = "";
  let failed = false;
  for (let i = 0; i < MAX_PAGES; i++) {
    const r = await ctx.api(`/api/products?limit=60${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, 4000);
    if (!ok(r) || !Array.isArray(r.data.items) || r.headers.get("x-catalog-live") === "false") { failed = true; break; }
    for (const p of r.data.items) {
      if (!p?.handle) continue;
      const when = Date.parse(p.updatedAt || p.createdAt || "");
      products.push({ loc: `${ctx.origin}${productPath(p.handle)}`, lastmod: Number.isFinite(when) ? new Date(when).toISOString().slice(0, 10) : "" });
      const parts = String(p.categoryHandle || "").split("/").filter(Boolean);
      for (let n = 1; n <= parts.length; n++) categories.add(parts.slice(0, n).join("/"));
    }
    cursor = r.data.nextCursor || "";
    if (!cursor) break;
  }
  // a failed read is not cached (try again next time); a catalogue over the cap is, or every crawl would re-read all of it
  if (failed || cursor) console.warn(`sitemap for ${ctx.host} is partial: ${products.length} products listed`);

  // only pages the owner wrote: the default texts are the same on every shop
  const sf = await ctx.api("/api/storefront");
  const pages = ok(sf) ? Object.keys(PAGE_TITLES).filter((k) => String(sf.data.pages?.[k] || "").trim()) : [];

  const urls = [
    home,
    ...(products.length ? [{ loc: `${ctx.origin}/shop` }] : []),
    ...(categories.size ? [{ loc: `${ctx.origin}/categories` }] : []),
    ...[...categories].sort().map((h) => ({ loc: `${ctx.origin}${categoryPath(h)}` })),
    ...products,
    ...pages.map((k) => ({ loc: `${ctx.origin}/p/${k}` })),
  ];
  return text(urlset(urls), 200, "application/xml", !failed);
}
