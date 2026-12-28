/**
 * "looq" backend: our own platform server (docs/api.md). Catalogue, cart, checkout and accounts all live there.
 * Every method returns the shared shapes from @looq-store/shared, which is exactly what the UI consumes.
 */
import { API_BASE, ApiError, FRIENDLY, getCartId, getOrderToken, qs, rawRequest, setCartId, setOrderToken } from "./http";
import { AUTH_MODE, getBearer, identityHeaders, setBearer, setCsrf } from "./session";

export const EXPRESS_EXTRA = 99; // docs/api.md: express = base + 99

export async function request(method, path, { body, query, headers, signal, timeoutMs, credentials } = {}) {
  const h = { ...identityHeaders(method, path), ...headers };
  // Only cart/checkout calls need the cart header (avoids needless CORS preflights on reads).
  if (path.startsWith("/api/cart") || path.startsWith("/api/checkout")) {
    const cid = getCartId();
    if (cid) h["X-Cart-Id"] = cid;
  }
  const data = await rawRequest(method, `${API_BASE}${path}${qs(query)}`, { body, headers: h, signal, timeoutMs, credentials });
  if (path.startsWith("/api/cart") && data?.id) setCartId(data.id);
  return data;
}

const orderHeaders = (id) => {
  const t = getOrderToken(id);
  return t ? { "X-Order-Token": t } : undefined;
};

const looqAuth = {
  providers: (o) => request("GET", "/api/auth/providers", { timeoutMs: 6000, ...o }),
  async me(o) {
    const r = await request("GET", "/api/auth/me", { timeoutMs: 8000, ...o });
    if (r?.csrfToken) setCsrf(r.csrfToken);
    return { user: r?.user || null };
  },
  register: (b) => request("POST", "/api/auth/register", { body: b }),
  verify: (token) => request("POST", "/api/auth/verify", { body: { token } }),
  resend: (email) => request("POST", "/api/auth/resend", { body: { email } }),
  async login({ email, password }) {
    const r = await request("POST", "/api/auth/login", { body: { email, password }, headers: AUTH_MODE === "bearer" ? { "X-Auth-Mode": "bearer" } : undefined });
    if (r?.csrfToken) setCsrf(r.csrfToken);
    if (AUTH_MODE === "bearer" && r?.accessToken) setBearer(r.accessToken);
    return { user: r.user };
  },
  async logout() { try { await request("POST", "/api/auth/logout"); } finally { setBearer(""); setCsrf(""); } },
  async logoutAll() { try { await request("POST", "/api/auth/logout-all"); } finally { setBearer(""); setCsrf(""); } },
  update: (b) => request("PATCH", "/api/auth/me", { body: b }),
  forgot: (email) => request("POST", "/api/auth/forgot", { body: { email } }),
  reset: ({ token, password }) => request("POST", "/api/auth/reset", { body: { token, password } }),
  changePassword: (b) => request("POST", "/api/auth/change-password", { body: b }),
  async googleStart(redirect) { return `${API_BASE}/api/auth/google/start?redirect=${encodeURIComponent(redirect || "/")}`; },
  async orders() { const r = await request("GET", "/api/account/orders"); return r?.items || []; },
  hasSession: () => !!getBearer() || AUTH_MODE === "cookie",
};

export function createLooq() {
  return {
    kind: "looq",
    caps: { facets: true, brandFilter: true, sorts: ["relevance", "newest", "price-asc", "price-desc", "discount", "popularity"], live: true, emailRequired: false, localOrders: false, passwordChange: true, ads: true },

    source: (o) => request("GET", "/api/source", o),
    products: (query, o) => request("GET", "/api/products", { query, ...o }),
    product: (idOrHandle, o) => request("GET", `/api/products/${encodeURIComponent(idOrHandle)}`, o),
    suggest: (q, o) => request("GET", "/api/search/suggest", { query: { q }, ...o }),
    related: (idOrHandle, limit = 12, o) => request("GET", `/api/products/${encodeURIComponent(idOrHandle)}/related`, { query: { limit }, ...o }),
    categoryTree: (depth = 2, o) => request("GET", "/api/categories/tree", { query: { depth }, ...o }),
    categories: (parent, depth = 1, o) => request("GET", "/api/categories", { query: { parent: parent || undefined, depth }, ...o }),
    categorySearch: (q, limit = 20, o) => request("GET", "/api/categories/search", { query: { q, limit }, ...o }),
    category: (handle, o) => request("GET", "/api/category", { query: { handle }, ...o }),
    collections: (o) => request("GET", "/api/collections", o),

    getCart: (o) => request("GET", "/api/cart", o),
    addToCart: (productId, variantId, qty = 1) => request("POST", "/api/cart/items", { body: { productId, variantId, qty } }),
    setCartQty: (variantId, qty) => request("PATCH", "/api/cart/items", { body: { variantId, qty } }),
    removeFromCart: (variantId) => request("DELETE", `/api/cart/items/${encodeURIComponent(variantId)}`),
    clearCart: () => request("DELETE", "/api/cart"),
    /** Called after login/logout so the cart follows the shopper (the server links the cookie cart itself). */
    async syncCartIdentity() { return null; },

    /** Delivery choices for the checkout step. looq has two fixed speeds priced from the flat shipping rate. */
    async deliveryOptions({ cart, expressExtra }) {
      const base = cart?.shipping || 0;
      const extra = Number.isFinite(expressExtra) && expressExtra >= 0 ? expressExtra : EXPRESS_EXTRA; // /api/source `fees.expressExtra` when the server sends it
      return [
        { id: "standard", label: "Standard delivery", description: "Usually 4–7 business days", price: base },
        { id: "express", label: "Express delivery", description: "Usually 1–3 business days", price: base + extra, express: true },
      ];
    },
    async checkout(payload, idempotencyKey) {
      const res = await request("POST", "/api/checkout", { body: payload, headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined, timeoutMs: 30000 });
      if (res?.order?.id && res.token) setOrderToken(res.order.id, res.token);
      return res;
    },
    order: (id, o) => request("GET", `/api/orders/${encodeURIComponent(id)}`, { headers: orderHeaders(id), ...o }),
    async lookupOrder(orderNumber, contact) {
      const res = await request("POST", "/api/orders/lookup", { body: { orderNumber, contact } });
      if (res?.order?.id && res.token) setOrderToken(res.order.id, res.token);
      return res;
    },

    auth: looqAuth,
  };
}

export { ApiError, FRIENDLY };
