/**
 * Worker in front of the storefront's static assets (wrangler.jsonc: run_worker_first for everything but /assets/*).
 * It gives each shop's pages their own title, meta, JSON-LD, visible HTML, robots.txt, sitemap.xml, favicon.ico and real 404s,
 * so search engines can read them without JavaScript. Anything that goes wrong serves the plain SPA shell, as before. Never a 500.
 */
import { apiClient } from "./api.js";
import { robots, sitemap } from "./crawl.js";
import { favicon } from "./favicon.js";
import { buildPage, notFoundPage, pageNumber } from "./pages.js";
import { isApiPath, isNoindexPath, matchRoute } from "./routes.js";

const HTML_TTL = 60;
const CRAWL_TTL = 3600;
const CACHEABLE = new Set(["home", "shop", "category", "categories", "product", "static"]);
const BROWSER_CACHE = "public, max-age=0, must-revalidate";

/** The built index.html (with the _headers security headers), fetched without the visitor's conditional headers. */
const shell = (env, url) => env.ASSETS.fetch(new Request(new URL("/", url), { headers: { accept: "text/html" } }));

/** Cache key = host + path (+ deployed version, so a deploy never serves HTML pointing at old bundles). Of the query only ?page counts. */
const cacheKey = (env, url, path, page = 1) => new Request(`https://${url.host}${path}?v=${env.CF_VERSION_METADATA?.id || "dev"}${page > 1 ? `&page=${page}` : ""}`);

async function cached(key) {
  try { return await caches.default.match(key); } catch { return undefined; }
}
function store(ctx, key, response, ttl) {
  try {
    const copy = new Response(response.body, response);
    copy.headers.set("cache-control", `public, max-age=${ttl}`);
    ctx.waitUntil(caches.default.put(key, copy).catch(() => {}));
  } catch { /* caching is optional */ }
}
function fromCache(hit, cacheControl) {
  const res = new Response(hit.body, hit);
  res.headers.set("cache-control", cacheControl);
  res.headers.set("x-looq-cache", "hit");
  return res;
}

function rewrite(base, out) {
  const headers = new Headers(base.headers);
  for (const h of ["etag", "last-modified", "content-length"]) headers.delete(h);
  headers.set("cache-control", out.kind === "ok" && !out.private ? BROWSER_CACHE : "no-store");
  if (out.noindex) headers.set("x-robots-tag", "noindex");
  let rewriter = new HTMLRewriter()
    .on("head > title", { element: (e) => { e.remove(); } })
    .on('head > meta[name="description"]', { element: (e) => { e.remove(); } })
    // the shop's own icon (favicon.js), also for crawlers; the app swaps in the same one once it loads
    .on('head > link[rel="icon"]', { element: (e) => { e.setAttribute("href", "/favicon.ico"); e.removeAttribute("type"); } })
    .on("head", { element: (e) => { e.append(out.head, { html: true }); } });
  if (out.body) {
    rewriter = rewriter
      .on("#root", { element: (e) => { e.setInnerContent(out.body, { html: true }); } })
      .on("noscript", { element: (e) => { e.setInnerContent("Turn on JavaScript to add to your bag and check out."); } });
  }
  return rewriter.transform(new Response(base.body, { status: out.status || 200, headers }));
}

/** A path the app has no route for: a real file (favicon, verification file ...) or a 404. */
async function other(request, env, url) {
  const headers = new Headers(request.headers);
  headers.delete("if-none-match");
  headers.delete("if-modified-since");
  const res = await env.ASSETS.fetch(new Request(request.url, { method: "GET", headers, redirect: "manual" }));
  if (res.status >= 300 && res.status < 400) return res;
  const base = await shell(env, url);
  const isHtml = (res.headers.get("content-type") || "").includes("text/html");
  // the SPA fallback answers with index.html itself (same ETag); any other file is real
  if (res.ok && (!isHtml || res.headers.get("etag") !== base.headers.get("etag"))) return res;
  return rewrite(base, notFoundPage(""));
}

async function respond(request, env, ctx, url, path) {
  if (isApiPath(path)) return env.ASSETS.fetch(request);
  const shopCtx = {
    host: url.host,
    origin: `https://${url.host}`,
    demo: url.hostname.split(".")[0] === "demo",
    search: url.searchParams,
    platformDomain: env.PLATFORM_DOMAIN || "looqstore.com",
    api: apiClient(env, request, url.host, path === "/sitemap.xml" ? 12_000 : 4000),
  };

  if (path === "/robots.txt" || path === "/sitemap.xml") {
    const key = cacheKey(env, url, path);
    const hit = await cached(key);
    if (hit) return fromCache(hit, BROWSER_CACHE);
    const out = await (path === "/robots.txt" ? robots : sitemap)(shopCtx);
    if (out.status === 200 && out.cache) store(ctx, key, out.response.clone(), path === "/robots.txt" ? HTML_TTL : CRAWL_TTL);
    out.response.headers.set("cache-control", out.cache ? BROWSER_CACHE : "no-store");
    return out.response;
  }

  if (path === "/favicon.ico") return favicon(shopCtx, env, url);

  const route = matchRoute(path);
  if (!route) return other(request, env, url);

  const cacheable = CACHEABLE.has(route.name);
  const key = cacheable ? cacheKey(env, url, path, pageNumber(url.searchParams, route)) : null;
  if (cacheable) {
    const hit = await cached(key);
    if (hit) return fromCache(hit, BROWSER_CACHE);
  }
  const out = await buildPage(shopCtx, route);
  if (out.kind === "fallback") {
    const plain = await env.ASSETS.fetch(request);
    if (!out.noindex) return plain;
    const res = new Response(plain.body, plain); // a sample shop stays out of search even when a later API call fails
    res.headers.set("x-robots-tag", "noindex");
    return res;
  }
  const res = rewrite(await shell(env, url), out);
  if (cacheable && out.kind === "ok" && !out.partial) store(ctx, key, res.clone(), HTML_TTL);
  return res;
}

export default {
  async fetch(request, env, ctx) {
    if (request.method !== "GET" && request.method !== "HEAD") return env.ASSETS.fetch(request);
    const url = new URL(request.url);
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") || "/" : "/";
    let res;
    try {
      res = await respond(request, env, ctx, url, path);
    } catch (e) {
      console.error(`[storefront] ${url.host}${path}:`, e instanceof Error ? e.message : e);
      res = await env.ASSETS.fetch(request);
    }
    // whatever was served (also the plain fallback): private pages and the demo shop stay out of search
    if (url.hostname.split(".")[0] === "demo" || isNoindexPath(path)) {
      res = new Response(res.body, res);
      res.headers.set("x-robots-tag", "noindex");
    }
    return request.method === "HEAD" ? new Response(null, res) : res;
  },
};
