/**
 * URL <-> filter state for the catalogue (docs/api.md "Catalogue query").
 * The URL is the single source of truth: /c/<category path>?brand=a,b&attr.RAM=8GB&minPrice=100&sort=price-asc
 */
export const SORTS = [
  { value: "relevance", label: "Relevance" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "discount", label: "Better discount" },
  { value: "popularity", label: "Popularity" },
];
export const DEFAULT_SORT = "relevance";
const SORT_VALUES = new Set([...SORTS.map((s) => s.value), "featured"]);

const LISTS = ["brand", "color", "size", "tag"];
const NUMS = ["minPrice", "maxPrice", "minDiscount", "minRating"];

const splitList = (v) => (v ? String(v).split(",").map((s) => s.trim()).filter(Boolean) : []);
const num = (v) => {
  if (v === null || v === undefined || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

export const emptyFilters = () => ({
  q: "", category: "", collection: "", gender: "", brand: [], color: [], size: [], tag: [], attrs: {},
  minPrice: undefined, maxPrice: undefined, minDiscount: undefined, minRating: undefined, inStock: false, sort: DEFAULT_SORT,
});

/** `pathCategory` = handle path from the /c/* splat (wins over ?category=). */
export function filtersFromParams(sp, pathCategory = "") {
  const f = emptyFilters();
  f.q = sp.get("q") || "";
  f.category = pathCategory || sp.get("category") || "";
  f.collection = sp.get("collection") || "";
  f.gender = sp.get("gender") || "";
  for (const k of LISTS) f[k] = splitList(sp.get(k));
  for (const k of NUMS) f[k] = num(sp.get(k));
  f.inStock = sp.get("inStock") === "1";
  const s = sp.get("sort");
  f.sort = s && SORT_VALUES.has(s) ? s : DEFAULT_SORT;
  for (const [k, v] of sp.entries()) {
    if (!k.startsWith("attr.")) continue;
    const name = k.slice(5);
    const vals = splitList(v);
    if (name && vals.length) f.attrs[name] = vals;
  }
  return f;
}

/** Write filters back into a fresh URLSearchParams (category only when `withCategory`; the /c/ route carries it in the path). */
export function paramsFromFilters(f, { withCategory = false } = {}) {
  const sp = new URLSearchParams();
  if (f.q) sp.set("q", f.q);
  if (withCategory && f.category) sp.set("category", f.category);
  if (f.collection) sp.set("collection", f.collection);
  if (f.gender) sp.set("gender", f.gender);
  for (const k of LISTS) if (f[k]?.length) sp.set(k, f[k].join(","));
  for (const [name, vals] of Object.entries(f.attrs || {})) if (vals?.length) sp.set(`attr.${name}`, vals.join(","));
  for (const k of NUMS) if (f[k] !== undefined && f[k] !== null) sp.set(k, String(f[k]));
  if (f.inStock) sp.set("inStock", "1");
  if (f.sort && f.sort !== DEFAULT_SORT) sp.set("sort", f.sort);
  return sp;
}

/**
 * The ?page=N a listing URL starts at, by the rule of pageNumber() in worker/pages.js: a sorted or filtered URL (and a junk
 * value) is page 1. `onCategoryPath`: on /c/... the category comes from the path, so ?category= is not a filter there.
 */
export function pageFromParams(sp, { onCategoryPath = false } = {}) {
  if (paramsFromFilters(filtersFromParams(sp), { withCategory: !onCategoryPath }).toString()) return 1;
  const raw = sp.get("page") || "";
  return /^[1-9]\d{0,5}$/.test(raw) ? Number(raw) : 1;
}

/** Page 1 is the plain path: it has no ?page. */
export const pageHref = (path, page) => (page > 1 ? `${path}?page=${page}` : path);

/** Number of active facet filters (not counting q / category / sort). */
export function activeFilterCount(f) {
  let n = f.brand.length + f.color.length + f.size.length + f.tag.length + Object.values(f.attrs).reduce((t, v) => t + v.length, 0);
  if (f.minPrice !== undefined || f.maxPrice !== undefined) n += 1;
  if (f.minDiscount !== undefined) n += 1;
  if (f.minRating !== undefined) n += 1;
  if (f.inStock) n += 1;
  if (f.gender) n += 1;
  if (f.collection) n += 1;
  return n;
}

/** Plain query object for api.products (values are strings; empty ones are dropped by the client). */
export function toApiQuery(f, extra = {}) {
  const q = {
    q: f.q || undefined,
    category: f.category || undefined,
    collection: f.collection || undefined,
    gender: f.gender || undefined,
    minPrice: f.minPrice,
    maxPrice: f.maxPrice,
    minDiscount: f.minDiscount,
    minRating: f.minRating,
    inStock: f.inStock ? 1 : undefined,
    sort: f.sort,
  };
  for (const k of LISTS) if (f[k]?.length) q[k] = f[k].join(",");
  for (const [name, vals] of Object.entries(f.attrs || {})) if (vals?.length) q[`attr.${name}`] = vals.join(",");
  return { ...q, ...extra };
}

/** Stable cache key for a query (keys sorted). */
export function queryKey(query) {
  return JSON.stringify(Object.keys(query).sort().filter((k) => query[k] !== undefined && query[k] !== "").map((k) => [k, query[k]]));
}

export const toggleIn = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Link to a category listing (handle = slash path). */
export const categoryHref = (handle, search = "") => `/c/${String(handle || "").split("/").map(encodeURIComponent).join("/")}${search ? (search.startsWith("?") ? search : `?${search}`) : ""}`;

export function filterChips(f, { money } = {}) {
  const chips = [];
  for (const v of f.brand) chips.push({ k: `brand:${v}`, label: v, patch: { brand: f.brand.filter((x) => x !== v) } });
  for (const v of f.color) chips.push({ k: `color:${v}`, label: v, patch: { color: f.color.filter((x) => x !== v) } });
  for (const v of f.size) chips.push({ k: `size:${v}`, label: `Size ${v}`, patch: { size: f.size.filter((x) => x !== v) } });
  for (const v of f.tag) chips.push({ k: `tag:${v}`, label: v, patch: { tag: f.tag.filter((x) => x !== v) } });
  for (const [name, vals] of Object.entries(f.attrs)) {
    for (const v of vals) chips.push({ k: `attr:${name}:${v}`, label: `${name}: ${v}`, patch: { attrs: { ...f.attrs, [name]: vals.filter((x) => x !== v) } } });
  }
  if (f.minPrice !== undefined || f.maxPrice !== undefined) {
    const fmt = (n) => (money ? money(n) : String(n));
    const label = f.minPrice !== undefined && f.maxPrice !== undefined ? `${fmt(f.minPrice)} – ${fmt(f.maxPrice)}` : f.minPrice !== undefined ? `Over ${fmt(f.minPrice)}` : `Under ${fmt(f.maxPrice)}`;
    chips.push({ k: "price", label, patch: { minPrice: undefined, maxPrice: undefined } });
  }
  if (f.minDiscount !== undefined) chips.push({ k: "discount", label: `${f.minDiscount}% off or more`, patch: { minDiscount: undefined } });
  if (f.minRating !== undefined) chips.push({ k: "rating", label: `${f.minRating}★ & up`, patch: { minRating: undefined } });
  if (f.inStock) chips.push({ k: "stock", label: "In stock", patch: { inStock: false } });
  if (f.gender) chips.push({ k: "gender", label: f.gender, patch: { gender: "" } });
  if (f.collection) chips.push({ k: "collection", label: `Collection: ${f.collection}`, patch: { collection: "" } });
  return chips;
}

export const CLEAR_PATCH = { collection: "", gender: "", brand: [], color: [], size: [], tag: [], attrs: {}, minPrice: undefined, maxPrice: undefined, minDiscount: undefined, minRating: undefined, inStock: false };

/** Coerce an untrusted filters object (e.g. from the assistant) into valid listing filters. Unknown keys are dropped. */
export function sanitizeFilters(raw) {
  const f = emptyFilters();
  const r = raw && typeof raw === "object" ? raw : {};
  const text = (v) => (typeof v === "string" ? v.trim().slice(0, 120) : "");
  const list = (v) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).map((x) => text(String(x))).filter(Boolean).slice(0, 20);
  const n = (v) => { const x = Number(v); return Number.isFinite(x) && x >= 0 ? x : undefined; };
  f.q = text(r.q);
  f.category = text(r.category).replace(/^\/+|\/+$/g, "");
  f.collection = text(r.collection);
  f.gender = text(r.gender);
  for (const k of LISTS) f[k] = list(r[k]);
  for (const k of NUMS) f[k] = n(r[k]);
  f.inStock = r.inStock === true || r.inStock === 1 || r.inStock === "1";
  f.sort = typeof r.sort === "string" && SORT_VALUES.has(r.sort) ? r.sort : DEFAULT_SORT;
  if (r.attrs && typeof r.attrs === "object" && !Array.isArray(r.attrs)) {
    for (const [name, vals] of Object.entries(r.attrs).slice(0, 12)) { const v = list(vals); if (text(name) && v.length) f.attrs[text(name)] = v; }
  }
  return f;
}

/** Listing URL for a filters object: category => /c/…, search text only => /search?q=…, otherwise /shop. */
export function listingHref(filters) {
  const f = sanitizeFilters(filters);
  const toSearch = !f.category && !!f.q;
  const search = paramsFromFilters(f, { withCategory: toSearch }).toString();
  const path = toSearch ? "/search" : f.category ? categoryHref(f.category) : "/shop";
  return `${path}${search ? `?${search}` : ""}`;
}
