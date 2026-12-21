import { toast } from "@looq-store/shared/ui";

/** Base URL of the store API. Empty = same origin (Vite dev proxy / reverse proxy). Set at BUILD time. */
export const API_BASE = (import.meta.env.VITE_STORE_API_URL || "").replace(/\/+$/, "");

const KEY = "looq.adminKey";
/** The admin key lives ONLY in sessionStorage (cleared when the tab closes). Never in env / bundle. */
export const keyStore = {
  get: () => {
    try { return sessionStorage.getItem(KEY) || ""; } catch { return ""; }
  },
  set: (k) => {
    try { sessionStorage.setItem(KEY, k); } catch { /* storage blocked */ }
  },
  clear: () => {
    try { sessionStorage.removeItem(KEY); } catch { /* storage blocked */ }
  },
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
  return () => { if (onUnauthorized === fn) onUnauthorized = () => {}; };
};

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let lastRateToast = 0;

async function request(path, { method = "GET", json, raw, headers = {}, key, silent401 = false, response = "json", signal } = {}) {
  const h = { Accept: "application/json", "X-Admin-Key": key ?? keyStore.get(), ...headers };
  let body;
  if (json !== undefined) { h["Content-Type"] = "application/json"; body = JSON.stringify(json); }
  else if (raw !== undefined) { h["Content-Type"] = "application/octet-stream"; body = raw; }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { method, headers: h, body, signal, credentials: "omit", cache: "no-store" });
  } catch (e) {
    if (e?.name === "AbortError") throw e;
    throw new ApiError(0, "network", `Can't reach the store API${API_BASE ? ` at ${API_BASE}` : ""}. Is the server running?`);
  }

  if (!res.ok) {
    let payload = null;
    try { payload = await res.json(); } catch { /* not json */ }
    const err = payload?.error || {};
    if (res.status === 401 && !silent401) onUnauthorized();
    if (res.status === 429 && Date.now() - lastRateToast > 3000) {
      lastRateToast = Date.now();
      toast.warning("Too many attempts — please wait a minute and try again.");
    }
    throw new ApiError(
      res.status,
      err.code || (res.status === 401 ? "unauthorized" : res.status === 429 ? "rate_limited" : "error"),
      err.message || (res.status === 401 ? "Admin key rejected." : res.status === 429 ? "Too many attempts, wait a bit." : `Request failed (${res.status})`),
      err.details
    );
  }
  if (response === "blob") {
    const cd = res.headers.get("content-disposition") || "";
    const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
    return { blob: await res.blob(), filename: m ? decodeURIComponent(m[1]) : null };
  }
  if (res.status === 204) return null;
  try { return await res.json(); } catch { return null; }
}

const qs = (params = {}) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") p.set(k, String(v)); });
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const api = {
  /** Validate a candidate key without triggering the global "signed out" handler. */
  ping: (key) => request("/api/admin/ping", { key, silent401: true }),
  stats: () => request("/api/admin/stats"),
  source: () => request("/api/admin/source"),
  validateSource: () => request("/api/admin/source/validate", { method: "POST" }),
  template: (format) => request(`/api/admin/source/template${qs({ format })}`, { response: "blob" }),

  products: (params) => request(`/api/admin/products${qs(params)}`),
  createProduct: (p) => request("/api/admin/products", { method: "POST", json: p }),
  updateProduct: (id, p) => request(`/api/admin/products/${encodeURIComponent(id)}`, { method: "PUT", json: p }),
  deleteProduct: (id) => request(`/api/admin/products/${encodeURIComponent(id)}`, { method: "DELETE" }),
  adjustStock: (id, body) => request(`/api/admin/products/${encodeURIComponent(id)}/stock`, { method: "PATCH", json: body }),

  orders: (params) => request(`/api/admin/orders${qs(params)}`),
  order: (id) => request(`/api/admin/orders/${encodeURIComponent(id)}`),
  setOrderStatus: (id, status) => request(`/api/admin/orders/${encodeURIComponent(id)}/status`, { method: "PATCH", json: { status } }),

  importProducts: (buffer, filename, dryRun) =>
    request(`/api/admin/import${qs({ filename, dryRun: dryRun ? 1 : undefined })}`, { method: "POST", raw: buffer }),

  storefront: () => request("/api/admin/storefront"),
  saveStorefront: (cfg) => request("/api/admin/storefront", { method: "PUT", json: cfg }),
  importStorefront: (buffer, filename) => request(`/api/admin/storefront/import${qs({ filename })}`, { method: "POST", raw: buffer }),
};

/* ---- v2: ads, sponsored products, public catalogue helpers (best-effort, used by pickers/preview) ---- */
const publicGet = async (path, signal) => {
  const res = await fetch(`${API_BASE}${path}`, { headers: { Accept: "application/json" }, signal, credentials: "omit" });
  if (!res.ok) throw new ApiError(res.status, "error", `Request failed (${res.status})`);
  return res.json();
};

Object.assign(api, {
  ads: () => request("/api/admin/ads"),
  saveAds: (cfg) => request("/api/admin/ads", { method: "PUT", json: cfg }),
  adCreatives: () => request("/api/admin/ads/creatives"),
  createCreative: (c) => request("/api/admin/ads/creatives", { method: "POST", json: c }),
  updateCreative: (id, c) => request(`/api/admin/ads/creatives/${encodeURIComponent(id)}`, { method: "PUT", json: c }),
  deleteCreative: (id) => request(`/api/admin/ads/creatives/${encodeURIComponent(id)}`, { method: "DELETE" }),
  adStats: () => request("/api/admin/ads/stats"),
  setSponsored: (id, sponsored) => request(`/api/admin/products/${encodeURIComponent(id)}/sponsored`, { method: "PATCH", json: { sponsored } }),

  /** Public, unauthenticated catalogue reads (category / collection pickers, preview routes). */
  categoriesTop: (signal) => publicGet("/api/categories?depth=1", signal),
  categorySearch: (q, signal) => publicGet(`/api/categories/search${qs({ q, limit: 12 })}`, signal),
  collections: (signal) => publicGet("/api/collections", signal),
  sampleProducts: (signal) => publicGet("/api/products?limit=1", signal),
});
