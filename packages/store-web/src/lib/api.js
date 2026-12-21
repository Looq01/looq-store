/**
 * Storefront API client. Contract: docs/api.md.
 * - Base URL comes from VITE_STORE_API_URL at build time ("" = same origin / dev proxy).
 * - Cart identity: cookie (credentials: "include") AND X-Cart-Id header from localStorage (cross-origin hosting).
 * - Order access: per-order token kept in localStorage, sent as X-Order-Token.
 * No secrets live in this bundle; the admin key is never used here.
 */
export const API_BASE = (import.meta.env.VITE_STORE_API_URL || "").replace(/\/+$/, "");

const CART_KEY = "looq.cartId";
const TOKENS_KEY = "looq.orderTokens";

const store = {
  get(k) { try { return window.localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { window.localStorage.setItem(k, v); } catch { /* private mode */ } },
  del(k) { try { window.localStorage.removeItem(k); } catch { /* ignore */ } },
};

export const getCartId = () => store.get(CART_KEY);
export const setCartId = (id) => (id ? store.set(CART_KEY, id) : store.del(CART_KEY));

function readTokens() {
  try { return JSON.parse(store.get(TOKENS_KEY) || "{}") || {}; } catch { return {}; }
}
export const getOrderToken = (orderId) => readTokens()[orderId] || null;
export function setOrderToken(orderId, token) {
  if (!orderId || !token) return;
  const all = readTokens();
  all[orderId] = token;
  // keep the map small
  const keys = Object.keys(all);
  if (keys.length > 25) delete all[keys[0]];
  store.set(TOKENS_KEY, JSON.stringify(all));
}

export class ApiError extends Error {
  constructor({ status = 0, code = "error", message = "Something went wrong", details }) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
  /** No response at all, or a gateway/proxy that could not reach the server. */
  get isNetwork() { return this.status === 0 || this.status === 502 || this.status === 503 || this.status === 504; }
}

const FRIENDLY = {
  0: "We can't reach the store right now. Check your connection and try again.",
  404: "We couldn't find that.",
  502: "We can't reach the store right now. Check your connection and try again.",
  503: "We can't reach the store right now. Check your connection and try again.",
  504: "We can't reach the store right now. Check your connection and try again.",
  429: "Too many requests. Please wait a moment and try again.",
  500: "Something went wrong on our side. Please try again.",
};

function qs(query) {
  if (!query) return "";
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "" || Number.isNaN(v)) continue;
    p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

async function request(method, path, { body, query, headers, signal, timeoutMs = 15000, credentials = "include" } = {}) {
  const h = { Accept: "application/json", ...headers };
  if (body !== undefined) h["Content-Type"] = "application/json";
  // Only cart/checkout calls need the cart header (avoids needless CORS preflights on reads).
  if (path.startsWith("/api/cart") || path.startsWith("/api/checkout")) {
    const cid = getCartId();
    if (cid) h["X-Cart-Id"] = cid;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new Error("timeout")), timeoutMs);
  const onAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  let res;
  try {
    res = await fetch(`${API_BASE}${path}${qs(query)}`, {
      method,
      credentials,
      headers: h,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e; // caller cancelled on purpose
    throw new ApiError({ status: 0, code: "network", message: FRIENDLY[0] });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
  let data = null;
  try {
    const text = await res.text();
    data = text ? JSON.parse(text) : null;
  } catch { /* non-JSON body */ }
  if (!res.ok) {
    const err = data?.error || {};
    throw new ApiError({
      status: res.status,
      code: err.code || `http_${res.status}`,
      message: err.message || FRIENDLY[res.status] || FRIENDLY[500],
      details: err.details,
    });
  }
  if (path.startsWith("/api/cart") && data?.id) setCartId(data.id);
  return data;
}

const orderHeaders = (id) => {
  const t = getOrderToken(id);
  return t ? { "X-Order-Token": t } : undefined;
};

/** Assistant endpoint: /api/assistant, with a one-time fallback to /store/assistant (404). Override with VITE_ASSISTANT_PATH. */
const ASSISTANT_PATHS = import.meta.env.VITE_ASSISTANT_PATH ? [import.meta.env.VITE_ASSISTANT_PATH] : ["/api/assistant", "/store/assistant"];
let assistantAt = 0;

export const api = {
  source: (o) => request("GET", "/api/source", o),
  storefront: (o) => request("GET", "/api/storefront", o),
  products: (query, o) => request("GET", "/api/products", { query, ...o }),
  product: (idOrHandle, o) => request("GET", `/api/products/${encodeURIComponent(idOrHandle)}`, o),
  suggest: (q, o) => request("GET", "/api/search/suggest", { query: { q }, ...o }),
  related: (idOrHandle, limit = 12, o) => request("GET", `/api/products/${encodeURIComponent(idOrHandle)}/related`, { query: { limit }, ...o }),

  /* categories: tree of arbitrary depth, always fetched lazily */
  categoryTree: (depth = 2, o) => request("GET", "/api/categories/tree", { query: { depth }, ...o }),
  categories: (parent, depth = 1, o) => request("GET", "/api/categories", { query: { parent: parent || undefined, depth }, ...o }),
  categorySearch: (q, limit = 20, o) => request("GET", "/api/categories/search", { query: { q, limit }, ...o }),
  category: (handle, o) => request("GET", "/api/category", { query: { handle }, ...o }),
  collections: (o) => request("GET", "/api/collections", o),

  /** Only the chat text + page context are sent; no cookies (credentials omitted). */
  assistant: async (body, o) => {
    for (;;) {
      try {
        return await request("POST", ASSISTANT_PATHS[assistantAt], { body, timeoutMs: 40000, credentials: "omit", ...o });
      } catch (e) {
        if (e?.status === 404 && assistantAt < ASSISTANT_PATHS.length - 1) { assistantAt += 1; continue; }
        throw e;
      }
    }
  },

  /* ads (all public, no secrets) */
  adsConfig: (o) => request("GET", "/api/ads/config", { timeoutMs: 6000, ...o }),
  adsDirect: (placement, device, o) => request("GET", "/api/ads/direct", { query: { placement, device }, timeoutMs: 6000, ...o }),
  adsSponsored: (query, o) => request("GET", "/api/ads/sponsored", { query, timeoutMs: 6000, ...o }),

  getCart: (o) => request("GET", "/api/cart", o),
  addToCart: (productId, variantId, qty = 1) => request("POST", "/api/cart/items", { body: { productId, variantId, qty } }),
  setCartQty: (variantId, qty) => request("PATCH", "/api/cart/items", { body: { variantId, qty } }),
  removeFromCart: (variantId) => request("DELETE", `/api/cart/items/${encodeURIComponent(variantId)}`),
  clearCart: () => request("DELETE", "/api/cart"),

  checkout: async (payload, idempotencyKey) => {
    const res = await request("POST", "/api/checkout", {
      body: payload,
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
      timeoutMs: 30000,
    });
    if (res?.order?.id && res.token) setOrderToken(res.order.id, res.token);
    return res;
  },
  order: (id, o) => request("GET", `/api/orders/${encodeURIComponent(id)}`, { headers: orderHeaders(id), ...o }),
  lookupOrder: async (orderNumber, contact) => {
    const res = await request("POST", "/api/orders/lookup", { body: { orderNumber, contact } });
    if (res?.order?.id && res.token) setOrderToken(res.order.id, res.token);
    return res;
  },
  newsletter: (email) => request("POST", "/api/newsletter", { body: { email } }),
};

/** Fire-and-forget analytics beacon (ad impressions/clicks). Never throws, never sends cookies. */
export function beacon(path, body) {
  try {
    fetch(`${API_BASE}${path}`, { method: "POST", credentials: "omit", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {});
  } catch { /* ignore */ }
}
export const adEvent = (body) => beacon("/api/ads/event", body);
/** Absolute URL for an API-relative link (e.g. the ad click redirect). */
export const apiUrl = (p) => (/^https?:\/\//i.test(p) ? p : `${API_BASE}${p}`);

export const eventsUrl = () => `${API_BASE}/api/events`;
