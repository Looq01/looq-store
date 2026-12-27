/**
 * Commerce backend facade. Every page/provider talks to `backend` (directly or through `lib/api.js`), never to a concrete store.
 *
 *   boot:  GET /api/tenant/public  (fail-soft: unreachable / 404 => the "looq" backend)
 *   pick:  VITE_COMMERCE_BACKEND=looq|medusa (build-time override, wins)  >  tenant.backend  >  "looq"
 *
 * Implementations (same method names, same shared shapes): ./looq.js (our platform server) and ./medusa.js (Medusa v2 Store API,
 * also OUR `/store/*` mirror). Calls made before the tenant is known simply wait for it (max ~5 s).
 */
import { API_BASE, rawRequest } from "./http";
import { createLooq } from "./looq";
import { createMedusa } from "./medusa";

const DEFAULT_TENANT = { slug: "", name: "", backend: "looq", features: { ai: null, google: false, mcp: false }, aiCanCompletePayment: false };
const ENV_BACKEND = String(import.meta.env.VITE_COMMERCE_BACKEND || "").toLowerCase();

let tenant = DEFAULT_TENANT;
let impl = createLooq();
let ready = null;
const listeners = new Set();

function select(t) {
  tenant = { ...DEFAULT_TENANT, ...t, features: { ...DEFAULT_TENANT.features, ...(t?.features || {}) } };
  const kind = ENV_BACKEND === "medusa" || ENV_BACKEND === "looq" ? ENV_BACKEND : tenant.backend === "medusa" ? "medusa" : "looq";
  if (kind === "medusa") {
    const cfg = tenant.medusa || {};
    impl = createMedusa({
      // env fallbacks cover `VITE_COMMERCE_BACKEND=medusa` on a tenant without Medusa config: default to OUR /store mirror on the API origin
      baseUrl: cfg.baseUrl || import.meta.env.VITE_MEDUSA_URL || API_BASE || (typeof window !== "undefined" ? window.location.origin : ""),
      publishableKey: cfg.publishableKey || import.meta.env.VITE_MEDUSA_PUBLISHABLE_KEY || "",
      tenant,
    });
  } else impl = createLooq();
  tenant = { ...tenant, backend: kind };
  listeners.forEach((l) => l());
}

/** Resolves once the tenant is known (never rejects). Safe to call repeatedly. */
export function initBackend() {
  if (!ready) {
    ready = rawRequest("GET", `${API_BASE}/api/tenant/public`, { timeoutMs: 5000, credentials: "omit" })
      .then((t) => select(t && typeof t === "object" ? t : {}))
      .catch((e) => {
        // this address isn't a shop (e.g. a mistyped or reserved subdomain): say so instead of showing an empty store
        if (e?.status === 404 && (e?.code === "tenant_not_found" || /no store lives/i.test(e?.message || ""))) missing = true;
        // the shop exists but its owner hasn't paid yet (or the plan lapsed): show "opening soon", not an empty store
        if (e?.code === "shop_not_open") closed = true;
        select({});
      });
  }
  return ready;
}

let missing = false;
let closed = false;
/** True when the shop exists but isn't open to shoppers yet. */
export const isShopClosed = () => closed;
/** True when the API says no shop lives at this address. */
export const isShopMissing = () => missing;
export const getTenant = () => tenant;
export const getBackendKind = () => impl.kind;
export const getCaps = () => impl.caps;
export const onBackendChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

const wait = (fn) => (...args) => initBackend().then(() => fn(impl)(...args));

/** Facade: same surface as the implementations, but every call waits for the tenant first. */
export const backend = {
  source: wait((b) => b.source),
  products: wait((b) => b.products),
  product: wait((b) => b.product),
  suggest: wait((b) => b.suggest),
  related: wait((b) => b.related),
  categoryTree: wait((b) => b.categoryTree),
  categories: wait((b) => b.categories),
  categorySearch: wait((b) => b.categorySearch),
  category: wait((b) => b.category),
  collections: wait((b) => b.collections),
  getCart: wait((b) => b.getCart),
  addToCart: wait((b) => b.addToCart),
  setCartQty: wait((b) => b.setCartQty),
  removeFromCart: wait((b) => b.removeFromCart),
  clearCart: wait((b) => b.clearCart),
  syncCartIdentity: wait((b) => b.syncCartIdentity),
  deliveryOptions: wait((b) => b.deliveryOptions),
  checkout: wait((b) => b.checkout),
  order: wait((b) => b.order),
  lookupOrder: wait((b) => b.lookupOrder),
};

/** Accounts: same idea. looq => our cookie+CSRF (or bearer) endpoints, medusa => Medusa's emailpass/google. */
export const authBackend = new Proxy({}, {
  get: (_, name) => (...args) => initBackend().then(() => {
    const fn = impl.auth[name];
    if (typeof fn !== "function") throw new Error(`auth.${String(name)} is not available`);
    return fn(...args);
  }),
});
