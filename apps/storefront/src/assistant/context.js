import { categoryHref, emptyFilters, filtersFromParams, paramsFromFilters } from "../lib/filters";

/** Page kind for the assistant + (for listings) the active filters, from the URL. Nothing personal. */
export function pageInfo(pathname, search) {
  const sp = new URLSearchParams(search);
  if (pathname === "/") return { page: "home" };
  if (pathname === "/shop" || pathname.startsWith("/c/") || pathname === "/search") {
    const cat = pathname.startsWith("/c/") ? decodeURIComponent(pathname.slice(3)).replace(/^\/+|\/+$/g, "") : "";
    const f = filtersFromParams(sp, cat);
    const filters = {};
    for (const [k, v] of Object.entries(f)) {
      if (v === undefined || v === "" || v === false || (Array.isArray(v) && !v.length)) continue;
      if (k === "attrs") { if (Object.keys(v).length) filters.attrs = v; continue; }
      if (k === "sort" && v === "relevance") continue;
      if (k === "gender") continue;
      filters[k] = v;
    }
    return { page: pathname === "/search" ? "search" : "category", filters: Object.keys(filters).length ? filters : undefined };
  }
  if (pathname.startsWith("/product/")) return { page: "product" };
  if (pathname === "/cart") return { page: "cart" };
  if (pathname === "/wishlist") return { page: "wishlist" };
  if (pathname.startsWith("/order") || pathname === "/track") return { page: "order" };
  return { page: "other" };
}

/** { page, productId?, filters?, cartItemIds? }: the only data besides the message text that is sent. */
export function buildContext({ pathname, search, productId, cart }) {
  const info = pageInfo(pathname, search);
  const ctx = { page: info.page };
  if (info.filters) ctx.filters = info.filters;
  if (info.page === "product" && productId) ctx.productId = productId;
  const ids = [...new Set((cart?.lines || []).map((l) => l.productId).filter(Boolean))].slice(0, 50);
  if (ids.length) ctx.cartItemIds = ids;
  return ctx;
}

const LISTS = ["brand", "color", "size", "tag"];
const num = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : undefined; };
const strs = (v) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]).filter((x) => typeof x === "string" || typeof x === "number").map((x) => String(x).trim().slice(0, 80)).filter(Boolean).slice(0, 20);

/** Turn an `apply_filters` payload into a listing URL. Keeps the shopper's current listing filters unless the payload sets them. */
export function filtersUrl(payload, { pathname, search }) {
  const onListing = pathname === "/shop" || pathname.startsWith("/c/") || pathname === "/search";
  const cur = onListing ? filtersFromParams(new URLSearchParams(search), pathname.startsWith("/c/") ? decodeURIComponent(pathname.slice(3)).replace(/^\/+|\/+$/g, "") : "") : emptyFilters();
  const p = payload || {};
  const next = { ...cur };
  if (typeof p.q === "string") next.q = p.q.trim().slice(0, 120);
  if (typeof p.category === "string") next.category = p.category.replace(/^\/+|\/+$/g, "").slice(0, 200);
  if (typeof p.collection === "string") next.collection = p.collection.slice(0, 80);
  for (const k of LISTS) if (k in p) next[k] = strs(p[k]);
  if (p.attrs && typeof p.attrs === "object" && !Array.isArray(p.attrs)) next.attrs = Object.fromEntries(Object.entries(p.attrs).map(([k, v]) => [String(k).slice(0, 60), strs(v)]).filter(([, v]) => v.length).slice(0, 12));
  for (const k of ["minPrice", "maxPrice", "minDiscount", "minRating"]) if (k in p) next[k] = num(p[k]);
  if ("inStock" in p) next.inStock = !!p.inStock;
  if (typeof p.sort === "string") next.sort = p.sort;
  if (next.q && !next.category) {
    const sp = paramsFromFilters(next, { withCategory: false });
    return `/search?${sp.toString()}`;
  }
  const useSearch = (pathname === "/search" || (next.q && next.category));
  const sp = paramsFromFilters(next, { withCategory: useSearch });
  const s = sp.toString();
  const path = useSearch ? "/search" : next.category ? categoryHref(next.category) : "/shop";
  return `${path}${s ? `?${s}` : ""}`;
}

/** Short human summary of a payload for the "Apply these filters" button. */
export function describeFilters(p = {}, money) {
  const bits = [];
  if (p.q) bits.push(`“${p.q}”`);
  if (p.category) bits.push(String(p.category).split("/").pop().replace(/-/g, " "));
  for (const k of LISTS) if (strs(p[k]).length) bits.push(strs(p[k]).join(", "));
  if (p.attrs && typeof p.attrs === "object") for (const [k, v] of Object.entries(p.attrs)) if (strs(v).length) bits.push(`${k}: ${strs(v).join(", ")}`);
  if (num(p.minPrice) !== undefined && num(p.maxPrice) !== undefined) bits.push(`${money(num(p.minPrice))}–${money(num(p.maxPrice))}`);
  else if (num(p.maxPrice) !== undefined) bits.push(`under ${money(num(p.maxPrice))}`);
  else if (num(p.minPrice) !== undefined) bits.push(`over ${money(num(p.minPrice))}`);
  if (num(p.minRating) !== undefined) bits.push(`${num(p.minRating)}★ & up`);
  if (num(p.minDiscount) !== undefined) bits.push(`${num(p.minDiscount)}%+ off`);
  if (p.inStock) bits.push("in stock");
  if (typeof p.sort === "string" && p.sort !== "relevance") bits.push(`sorted by ${p.sort.replace("-", " ")}`);
  return bits;
}

/** Page the shopper is looking at → starter questions. */
export function starters(page, money, budget) {
  switch (page) {
    case "product": return ["Is this a good buy?", "What goes with this?", "Compare with similar products", "Any size or fit tips?"];
    case "category": case "search": return ["Show me the best rated ones", `Anything under ${money(Math.round(budget * 0.6))}?`, "Help me choose"];
    case "cart": return ["Anything I might be missing?", "Are there better deals on these?"];
    case "order": return ["Where is my order?", "How do returns work?"];
    default: return [`Gift ideas under ${money(budget)}`, "What's popular right now?", "Help me find a good deal"];
  }
}
