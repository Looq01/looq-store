/**
 * Storefront API client. Contract: docs/api.md.
 * - Platform calls (storefront config, ads, assistant, newsletter) always go to our server.
 * - Commerce calls (catalogue, cart, checkout, orders) go through the backend facade (./backend): our server ("looq") or a
 *   Medusa store, chosen at boot from GET /api/tenant/public. Components never need to know which.
 * - Base URL comes from VITE_STORE_API_URL at build time ("" = same origin / dev proxy).
 * No secrets live in this bundle; the admin key is never used here.
 */
import { API_BASE, ApiError, getCartId, getOrderToken, setCartId, setOrderToken } from "./backend/http";
import { backend } from "./backend";
import { request } from "./backend/looq";

export { API_BASE, ApiError, getCartId, setCartId, getOrderToken, setOrderToken };

/** Assistant endpoint: /api/assistant, with a one-time fallback to /store/assistant (404). Override with VITE_ASSISTANT_PATH. */
const ASSISTANT_PATHS = import.meta.env.VITE_ASSISTANT_PATH ? [import.meta.env.VITE_ASSISTANT_PATH] : ["/api/assistant", "/store/assistant"];
let assistantAt = 0;

export const api = {
  /* platform (our server) */
  storefront: (o) => request("GET", "/api/storefront", o),
  newsletter: (email) => request("POST", "/api/newsletter", { body: { email } }),

  /** v5 order modes. Both are optional on the server: the chat record is fire-and-forget (never blocks, failures ignored). */
  recordChatOrder: (body) => beacon("/api/orders/chat", body),
  /** Creates a gateway order with the owner's own keys (razorpay / stripe). The browser only ever holds publishable keys. */
  ownPayment: (body, o) => request("POST", "/api/orders/own-payment", { body, timeoutMs: 15000, credentials: "omit", ...o }),
  /** Hands Razorpay's checkout proof to the server, which checks the signature with the owner's secret before marking the order paid. */
  ownPaymentVerify: (body, o) => request("POST", "/api/orders/own-payment/verify", { body, timeoutMs: 15000, credentials: "omit", ...o }),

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

  /* commerce (facade) */
  source: (o) => backend.source(o),
  products: (query, o) => backend.products(query, o),
  product: (idOrHandle, o) => backend.product(idOrHandle, o),
  suggest: (q, o) => backend.suggest(q, o),
  related: (idOrHandle, limit = 12, o) => backend.related(idOrHandle, limit, o),
  categoryTree: (depth = 2, o) => backend.categoryTree(depth, o),
  categories: (parent, depth = 1, o) => backend.categories(parent, depth, o),
  categorySearch: (q, limit = 20, o) => backend.categorySearch(q, limit, o),
  category: (handle, o) => backend.category(handle, o),
  collections: (o) => backend.collections(o),

  getCart: (o) => backend.getCart(o),
  addToCart: (productId, variantId, qty = 1) => backend.addToCart(productId, variantId, qty),
  setCartQty: (variantId, qty) => backend.setCartQty(variantId, qty),
  removeFromCart: (variantId) => backend.removeFromCart(variantId),
  clearCart: () => backend.clearCart(),
  syncCartIdentity: () => backend.syncCartIdentity(),

  deliveryOptions: (arg) => backend.deliveryOptions(arg),
  checkout: (payload, idempotencyKey) => backend.checkout(payload, idempotencyKey),
  order: (id, o) => backend.order(id, o),
  lookupOrder: (orderNumber, contact) => backend.lookupOrder(orderNumber, contact),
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
