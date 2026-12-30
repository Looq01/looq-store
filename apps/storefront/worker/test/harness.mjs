/**
 * Runs worker/index.js in plain Node: a stand-in for HTMLRewriter (only the selectors the Worker uses), the asset store and a
 * fake looq-store-api answering in the real server's shapes. All shop data here is test data.
 */
import { readFileSync } from "node:fs";
import { register, stripTypeScriptTypes } from "node:module";

// the Worker is bundled by wrangler: imports without an extension and .ts files need the same help in Node
const hooks = `
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
export async function resolve(spec, ctx, next) {
  try { return await next(spec, ctx); } catch (e) {
    if (spec.startsWith(".")) for (const ext of [".js", ".ts"]) { try { return await next(spec + ext, ctx); } catch {} }
    throw e;
  }
}
export async function load(url, ctx, next) {
  if (!url.endsWith(".ts")) return next(url, ctx);
  return { format: "module", shortCircuit: true, source: stripTypeScriptTypes(await readFile(new URL(url), "utf8")) };
}`;
if (!stripTypeScriptTypes) throw new Error("these tests need Node 22.13 or newer");
register(`data:text/javascript,${encodeURIComponent(hooks)}`);

const SELECTORS = {
  "head > title": /<title>[\s\S]*?<\/title>/,
  'head > meta[name="description"]': /<meta name="description"[^>]*>/,
  'head > link[rel="icon"]': /<link rel="icon"[^>]*>/,
  head: /<\/head>/,
  "#root": /<div id="root"><\/div>/,
  noscript: /<noscript>[\s\S]*?<\/noscript>/,
};

globalThis.HTMLRewriter = class {
  ops = [];
  on(selector, handlers) {
    if (!SELECTORS[selector]) throw new Error(`the test rewriter does not know ${selector}`);
    this.ops.push([selector, handlers]);
    return this;
  }
  transform(response) {
    const ops = this.ops;
    const body = new ReadableStream({
      async start(controller) {
        let html = await response.text();
        for (const [selector, { element }] of ops) {
          html = html.replace(SELECTORS[selector], (found) => {
            let out = found;
            element({
              remove: () => { out = ""; },
              append: (s) => { out = `${s}${found}`; },
              setInnerContent: (s) => { out = found.replace(/^(<[^>]*>)[\s\S]*(<\/[^>]*>)$/, (_, open, close) => `${open}${s}${close}`); },
              setAttribute: (name, value) => { out = out.replace(new RegExp(` ${name}="[^"]*"`), ` ${name}="${value}"`); },
              removeAttribute: (name) => { out = out.replace(new RegExp(` ${name}="[^"]*"`), ""); },
            });
            return out;
          });
        }
        controller.enqueue(new TextEncoder().encode(html));
        controller.close();
      },
    });
    return new Response(body, response);
  }
};

const INDEX = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const FAVICON = readFileSync(new URL("../../public/favicon.svg", import.meta.url), "utf8");

const assets = {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/favicon.svg") return new Response(FAVICON, { headers: { "content-type": "image/svg+xml" } });
    return new Response(INDEX, { headers: { "content-type": "text/html; charset=utf-8", etag: '"index"' } });
  },
};

export const product = (n, extra = {}) => ({
  id: `p${n}`, handle: `test-item-${n}`, title: `Test item ${n}`, price: 100 + n, currency: "INR", status: "active",
  images: [`https://images.example/${n}.jpg`], options: [], variants: [{ id: `v${n}`, label: "Default", price: 100 + n, stock: 9, options: {} }],
  category: "Beauty", categoryPath: ["Beauty"], categoryHandle: "beauty", updatedAt: "2026-01-02T00:00:00Z", ...extra,
});

const CATEGORY = { id: "beauty", name: "Beauty", handle: "beauty", productCount: 0, hasChildren: false };

/**
 * A fake API for one shop. `state`: "open" (default), "closed" (not paid), "missing" (no such shop), "down".
 * `live: false` is a sheet that cannot be read.
 */
export function fakeApi({ state = "open", sampleData = false, slug = "paidshop", name = "Paid Shop", products = [], config = {}, live = true } = {}) {
  const calls = [];
  const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", ...(live ? {} : { "x-catalog-live": "false" }) } });
  const fail = (status, code) => json({ error: { code, message: code } }, status);
  return {
    calls,
    async fetch(request) {
      const url = new URL(request.url);
      calls.push(url.pathname + url.search);
      if (state === "down") throw new Error("unreachable");
      if (state === "missing") return fail(404, "tenant_not_found");
      if (state === "closed") return fail(403, "shop_not_open");
      const shown = live ? products : [];
      const q = url.searchParams;
      if (url.pathname === "/api/tenant/public") return json({ slug, name, backend: "looq", sampleData });
      if (url.pathname === "/api/storefront") return json({ storeName: name, tagline: "", accent: "#111111", logoUrl: "", faviconUrl: "", hero: {}, home: { sections: [] }, contact: {}, pages: {}, ...config });
      if (url.pathname === "/api/categories/tree") return json({ items: shown.length ? [{ ...CATEGORY, productCount: shown.length }] : [] });
      if (url.pathname === "/api/category") return q.get("handle") === "beauty" && live ? json({ category: CATEGORY, breadcrumb: [CATEGORY], children: [] }) : fail(404, "category_not_found");
      if (url.pathname === "/api/products") {
        const limit = Number(q.get("limit") || 24);
        const start = q.has("cursor") ? Number(q.get("cursor")) : (Number(q.get("page") || 1) - 1) * limit;
        const items = shown.slice(start, start + limit);
        return json({ items, total: shown.length, page: Number(q.get("page") || 1), limit, nextCursor: start + limit < shown.length ? String(start + limit) : null, categories: [] });
      }
      const hit = url.pathname.startsWith("/api/products/") && shown.find((p) => p.handle === decodeURIComponent(url.pathname.split("/").pop()));
      return hit ? json(hit) : fail(404, "product_not_found");
    },
  };
}

const { default: worker } = await import("../index.js");

/** One request to the Worker, as `curl https://<host><path>` would make it. */
export async function get(host, path, api, { method = "GET" } = {}) {
  const res = await worker.fetch(new Request(`https://${host}${path}`, { method }), { API: api, ASSETS: assets }, { waitUntil: () => {} });
  const text = await res.text();
  return {
    status: res.status,
    headers: res.headers,
    text,
    title: /<title>([^<]*)<\/title>/.exec(text)?.[1],
    canonical: /<link rel="canonical" href="([^"]*)"/.exec(text)?.[1],
    noindexHeader: /noindex/i.test(res.headers.get("x-robots-tag") || ""),
    noindexMeta: /<meta name="robots" content="[^"]*noindex/i.test(text),
  };
}
