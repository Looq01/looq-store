import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_STOREFRONT, STORE_PAGE_KEYS, formatMoney, round2 } from "@looq-store/shared";
import { toast } from "@looq-store/shared/ui";
import { api, eventsUrl, setCartId } from "../lib/api";
import { getBackendKind, getCaps, getTenant, initBackend } from "../lib/backend";
import { applyBranding } from "../lib/brand";
import { invalidate } from "../lib/swr";
import { useCategoryTree } from "../hooks/useCategoryTree";
import { isHex, readableInk } from "../lib/format";
import { setStoreName } from "../hooks/usePageTitle";
import { availableModes, canOrder as canOrderFrom, mergeOrderModes, mergePages, mergeTheme } from "../lib/orderModes";

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

/** Used until /api/source answers, or when it can't be reached. Checkout stays off in that state. */
const FALLBACK_SOURCE = {
  source: "csv",
  label: "",
  capabilities: { read: true, write: false, realtime: false, catalogEdit: false },
  checkoutEnabled: false,
  checkoutDisabledReason: "We can't reach the store right now, so checkout is paused. Please try again in a moment.",
  catalogLive: true,
  catalogIssues: 0,
  paymentMethods: ["cod"],
  currency: "USD",
  freeShippingOver: 0,
  shippingFlat: 0,
};

const emptyCart = (currency) => ({ id: "", lines: [], itemCount: 0, subtotal: 0, shipping: 0, total: 0, currency });

/** Neutral hero used when the owner hasn't written one (the shared defaults are written for one vertical; this is a general store). */
const GENERIC_HERO = { eyebrow: "Just in", title: "Find something you'll love", subtitle: "Fresh arrivals and great prices, delivered to your door.", cta: "Shop now", imageUrl: "" };

/** The old built-in banner. Shops created before the default was emptied have it saved as if the owner wrote it. */
const LEGACY_ANNOUNCEMENT = "Free shipping on orders over ₹1,999";

function mergeConfig(remote) {
  const d = DEFAULT_STOREFRONT;
  const r = remote || {};
  const rh = r.hero || {};
  // a server that echoes the shared defaults is treated as "not customised"
  const stock = !rh.title || rh.title === d.hero.title;
  const custom = (k) => (rh[k] && rh[k] !== d.hero[k] ? { [k]: rh[k] } : {});
  const hero = stock ? { ...GENERIC_HERO, ...custom("imageUrl"), ...custom("cta"), ...custom("eyebrow") } : { ...d.hero, ...rh };
  return {
    ...d,
    ...r,
    hero,
    announcement: typeof r.announcement === "string" && r.announcement !== LEGACY_ANNOUNCEMENT ? r.announcement : "",
    layout: { ...d.layout, ...(r.layout || {}), density: ["compact", "comfortable", "spacious"].includes(r.layout?.density) ? r.layout.density : d.layout.density },
    footer: { ...d.footer, ...(r.footer || {}), columns: r.footer?.columns ?? d.footer.columns, legalLinks: r.footer?.legalLinks ?? d.footer.legalLinks },
    home: { sections: Array.isArray(r.home?.sections) ? r.home.sections : [] },
    contact: { ...d.contact, ...(r.contact || {}) },
    social: { ...d.social, ...(r.social || {}) },
    theme: mergeTheme(r.theme, d.theme),
    faviconUrl: typeof r.faviconUrl === "string" ? r.faviconUrl : "",
    pages: mergePages(r.pages, STORE_PAGE_KEYS),
    // server controlled: only a literal true hides the "Powered by looq" badge
    whiteLabel: r.whiteLabel === true,
    orderModes: mergeOrderModes(r.orderModes, d.orderModes),
  };
}

const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
/** Preview overlay: nested plain objects merge one level deep, everything else (incl. arrays such as home.sections) replaces. */
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
function overlay(base, patch) {
  if (!isObj(patch)) return base;
  const out = { ...(base || {}) };
  for (const [k, v] of Object.entries(patch)) {
    if (UNSAFE_KEYS.has(k)) continue; // a structured-cloned message can carry an own "__proto__" key
    out[k] = isObj(v) && isObj(out[k]) ? { ...out[k], ...v } : v;
  }
  return out;
}

/**
 * Origin of the page that embeds us, or "" when it can't be told (then the preview bridge stays OFF).
 * `ancestorOrigins` (Chromium, Safari) is exact; `document.referrer` is the fallback (the admin iframe sends its origin).
 */
function parentOrigin() {
  try {
    const a = window.location.ancestorOrigins;
    if (a && a.length) return a[0] === "null" ? "" : a[0];
  } catch { /* not available */ }
  try { return document.referrer ? new URL(document.referrer).origin : ""; } catch { return ""; }
}
/** Admin origin(s) allowed to drive the preview: VITE_ADMIN_ORIGIN (comma separated, build time, not a secret). Localhost is always allowed for dev. */
const ADMIN_ORIGINS = String(import.meta.env.VITE_ADMIN_ORIGIN || "").split(",").map((x) => x.trim().replace(/\/+$/, "")).filter(Boolean);
const isLocalOrigin = (o) => { try { const h = new URL(o).hostname; return h === "localhost" || h === "127.0.0.1" || h === "[::1]"; } catch { return false; } };

/**
 * Admin live preview: only when embedded (`?lsPreview=1`, inside an iframe) AND the embedding page is the configured admin
 * origin (or localhost in dev). Anyone else framing the storefront with ?lsPreview=1 gets a normal storefront that ignores them.
 */
const PREVIEW_PARENT = typeof window !== "undefined" && window.parent !== window && new URLSearchParams(window.location.search).get("lsPreview") === "1" ? parentOrigin() : "";
/** This shop's own admin: <slug>.<domain> is driven by https://<slug>-admin.<domain> (exact origin, never a wildcard). */
const PLATFORM_DOMAIN = String(import.meta.env.VITE_PLATFORM_DOMAIN || "looqstore.com").trim().toLowerCase();
/** Only hosts under the platform domain qualify (a custom domain like shop.co.uk must never trust shop-admin.co.uk, which anyone could register). */
const SELF_ADMIN = (() => {
  if (typeof window === "undefined") return "";
  const host = window.location.hostname.toLowerCase();
  const suffix = `.${PLATFORM_DOMAIN}`;
  if (!host.endsWith(suffix)) return "";
  const label = host.slice(0, -suffix.length);
  return label && label !== "www" && !label.includes(".") ? `https://${label}-admin${suffix}` : "";
})();
const PREVIEW = !!PREVIEW_PARENT && (ADMIN_ORIGINS.includes(PREVIEW_PARENT) || PREVIEW_PARENT === SELF_ADMIN || isLocalOrigin(PREVIEW_PARENT));

export default function StoreProvider({ children }) {
  const [boot, setBoot] = useState("loading"); // loading | ready | error
  const [source, setSource] = useState(null);
  const [remoteConfig, setRemoteConfig] = useState(null);
  const [cart, setCartState] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [bump, setBump] = useState(0);
  const [flights, setFlights] = useState([]);
  const [announcement, setAnnouncement] = useState("");
  const [backendInfo, setBackendInfo] = useState(() => ({ kind: getBackendKind(), caps: getCaps(), tenant: getTenant() }));

  const [preview, setPreview] = useState(null);
  const [previewAds, setPreviewAds] = useState(null);

  const src = source || FALLBACK_SOURCE;
  const config = useMemo(() => {
    const c = mergeConfig(preview ? overlay(remoteConfig, preview) : remoteConfig);
    // the admin preview can never switch the badge off: only the server's own answer counts
    return { ...c, whiteLabel: remoteConfig?.whiteLabel === true };
  }, [remoteConfig, preview]);
  const orderModes = useMemo(() => availableModes(config, { backendKind: backendInfo.kind, source: src }), [config, backendInfo.kind, src]);
  const canOrder = canOrderFrom(orderModes, src);

  /* ---------- admin preview bridge ---------- */
  useEffect(() => {
    if (!PREVIEW) return undefined;
    const onMsg = (e) => {
      if (e.source !== window.parent || e.origin !== PREVIEW_PARENT || !isObj(e.data) || e.data.type !== "looq-preview-config") return;
      if (isObj(e.data.config)) setPreview((p) => overlay(p || {}, e.data.config));
      if (isObj(e.data.ads)) setPreviewAds((p) => ({ ...(p || {}), ...e.data.ads }));
    };
    window.addEventListener("message", onMsg);
    window.parent.postMessage({ type: "looq-preview-ready" }, PREVIEW_PARENT); // never "*": only the admin origin may hear it
    return () => window.removeEventListener("message", onMsg);
  }, []);
  const srcRef = useRef(src);
  srcRef.current = src;

  /* ---------- bootstrap ---------- */
  const load = useCallback(async () => {
    setBoot("loading");
    await initBackend(); // tenant (looq | medusa); never rejects
    setBackendInfo({ kind: getBackendKind(), caps: getCaps(), tenant: getTenant() });
    const [s, c] = await Promise.allSettled([api.source({ timeoutMs: 8000 }), api.storefront({ timeoutMs: 8000 })]);
    if (s.status === "fulfilled") setSource(s.value);
    if (c.status === "fulfilled") setRemoteConfig(c.value);
    setBoot(s.status === "rejected" && c.status === "rejected" ? "error" : "ready");
    api.getCart().then(setCartState).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);

  /* ---------- branding ---------- */
  useEffect(() => {
    const root = document.documentElement;
    const accent = isHex(config.accent) ? config.accent.trim() : DEFAULT_STOREFRONT.accent;
    root.style.setProperty("--ls-accent", accent);
    root.style.setProperty("--ls-accent-ink", readableInk(accent));
  }, [config.accent]);
  useEffect(() => { applyBranding({ storeName: config.storeName, logoUrl: config.logoUrl, faviconUrl: config.faviconUrl, accent: isHex(config.accent) ? config.accent : DEFAULT_STOREFRONT.accent }); }, [config.storeName, config.logoUrl, config.faviconUrl, config.accent]);
  useEffect(() => { setStoreName(config.storeName); }, [config.storeName]);
  useEffect(() => { document.documentElement.dataset.density = config.layout.density; }, [config.layout.density]);
  // theme: curated background + font pair (CSS variables in store.css; system / local font stacks only)
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.bg = config.theme.background;
    el.dataset.font = config.theme.fontPair;
    el.dataset.corners = config.theme.corners || "soft";
    el.style.colorScheme = config.theme.background === "night" ? "dark" : "light";
  }, [config.theme.background, config.theme.fontPair, config.theme.corners]);

  /* ---------- live updates (SSE) ---------- */
  const live = backendInfo.caps?.live !== false;
  useEffect(() => {
    // /api/events is admin-only: anonymous shoppers would just collect 401s, so only the admin live preview listens
    if (typeof EventSource === "undefined" || !live || !PREVIEW) return undefined;
    let es;
    let retry;
    let delay = 1000;
    let burst;
    let closed = false;
    let opened = false;
    const refresh = (stock) => {
      clearTimeout(burst); // coalesce bursts (imports emit many events)
      burst = setTimeout(() => {
        invalidate("products");
        invalidate("product:");
        invalidate("categories");
        if (stock) api.getCart().then(setCartState).catch(() => {});
      }, 400);
    };
    const connect = () => {
      if (closed) return;
      es = new EventSource(eventsUrl());
      es.onopen = () => { opened = true; delay = 1000; };
      es.onmessage = (e) => {
        let ev;
        try { ev = JSON.parse(e.data); } catch { return; }
        if (ev?.type === "product.updated") refresh(false);
        else if (ev?.type === "stock.changed") refresh(true);
      };
      es.onerror = () => {
        es.close();
        // never connected (401/403 look like this: EventSource can't see the status): give up instead of retrying forever
        if (closed || !opened) return;
        retry = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 30000);
      };
    };
    connect();
    return () => { closed = true; clearTimeout(retry); clearTimeout(burst); es?.close(); };
  }, [live]);

  /* ---------- cart ---------- */
  const reprice = useCallback((base, lines) => {
    const s = srcRef.current;
    const subtotal = round2(lines.reduce((t, l) => t + l.unitPrice * l.qty, 0));
    const free = s.freeShippingOver > 0 && subtotal >= s.freeShippingOver;
    const shipping = lines.length === 0 || free ? 0 : s.shippingFlat;
    return {
      ...base,
      lines: lines.map((l) => ({ ...l, lineTotal: round2(l.unitPrice * l.qty) })),
      itemCount: lines.reduce((t, l) => t + l.qty, 0),
      subtotal,
      shipping,
      total: round2(subtotal + shipping),
    };
  }, []);

  const queue = useRef(Promise.resolve());
  const pending = useRef(0);
  /** Optimistic update + serialised server call. Resolves true/false. */
  const mutate = useCallback((optimistic, call) => {
    setCartState((c) => optimistic(c || emptyCart(srcRef.current.currency)));
    pending.current += 1;
    const p = queue.current
      .then(call)
      .then((next) => {
        pending.current -= 1;
        if (pending.current === 0) setCartState(next);
        return true;
      })
      .catch(async (err) => {
        pending.current -= 1;
        toast.error(err?.message || "Couldn't update your cart.");
        try {
          const fresh = await api.getCart();
          if (pending.current === 0) setCartState(fresh);
        } catch { /* keep optimistic state */ }
        return false;
      });
    queue.current = p;
    return p;
  }, []);

  const lineOf = (cart, variantId) => cart?.lines.find((l) => l.variantId === variantId);

  const addItem = useCallback(async (product, variant, qty = 1, opts = {}) => {
    const have = lineOf(cart, variant.id)?.qty || 0;
    if (variant.stock !== null && variant.stock !== undefined && have + qty > variant.stock) {
      toast.error(variant.stock === 0 ? "This item is out of stock." : `Only ${variant.stock} available${have ? ` (you have ${have} in your cart)` : ""}.`);
      return false;
    }
    if (opts.from && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setFlights((f) => [...f, { id: `${Date.now()}${Math.random()}`, image: variant.image || product.images?.[0], ...opts.from }]);
      window.dispatchEvent(new Event("looq:show-nav"));
    }
    const ok = await mutate(
      (c) => {
        const lines = c.lines.map((l) => ({ ...l }));
        const ex = lines.find((l) => l.variantId === variant.id);
        if (ex) ex.qty += qty;
        else lines.push({ productId: product.id, variantId: variant.id, qty, title: product.title, handle: product.handle, image: variant.image || product.images?.[0], variantLabel: variant.label, unitPrice: variant.price, compareAtPrice: variant.compareAtPrice, lineTotal: variant.price * qty, available: true, maxQty: variant.stock ?? null });
        return reprice(c, lines);
      },
      () => api.addToCart(product.id, variant.id, qty)
    );
    if (ok) {
      setBump((b) => b + 1);
      setAnnouncement(`${product.title} added to bag`);
      if (!opts.silent) toast.success("Added to bag", { action: { label: "View bag", onClick: () => setCartOpen(true) } });
    }
    return ok;
  }, [cart, mutate, reprice]);

  const setQty = useCallback((variantId, qty) => {
    if (qty <= 0) return removeItemRef.current?.(variantId);
    setAnnouncement("Cart updated");
    return mutate(
      (c) => reprice(c, c.lines.map((l) => (l.variantId === variantId ? { ...l, qty } : l))),
      () => api.setCartQty(variantId, qty)
    );
  }, [mutate, reprice]);

  const removeItemRef = useRef(null);
  const removeItem = useCallback(async (variantId) => {
    const gone = lineOf(cart, variantId);
    const ok = await mutate(
      (c) => reprice(c, c.lines.filter((l) => l.variantId !== variantId)),
      () => api.removeFromCart(variantId)
    );
    if (ok && gone) {
      setAnnouncement(`${gone.title} removed from cart`);
      toast.undo(`Removed ${gone.title}`, () => {
        mutate(
          (c) => reprice(c, [...c.lines, gone]),
          () => api.addToCart(gone.productId, gone.variantId, gone.qty)
        );
      });
    }
    return ok;
  }, [cart, mutate, reprice]);
  removeItemRef.current = removeItem;

  const refreshCart = useCallback(() => api.getCart().then(setCartState).catch(() => {}), []);
  const resetCart = useCallback(() => {
    setCartState(emptyCart(srcRef.current.currency));
    api.getCart().then(setCartState).catch(() => {});
  }, []);
  const forgetCart = useCallback(() => { setCartId(null); setCartState(emptyCart(srcRef.current.currency)); }, []);

  const value = useMemo(
    () => ({
      boot, reload: load, ready: boot !== "loading",
      source: src, sourceLoaded: !!source, config, orderModes, canOrder, previewAds, isPreview: PREVIEW,
      backendKind: backendInfo.kind, caps: backendInfo.caps, tenant: backendInfo.tenant,
      cart: cart || emptyCart(src.currency), cartLoaded: !!cart,
      cartOpen, openCart: () => setCartOpen(true), closeCart: () => setCartOpen(false),
      bump, flights, endFlight: (id) => setFlights((f) => f.filter((x) => x.id !== id)),
      announcement,
      addItem, setQty, removeItem, refreshCart, resetCart, forgetCart,
      money: (n, currency) => formatMoney(n, currency || src.currency),
    }),
    [boot, load, src, source, config, orderModes, canOrder, previewAds, backendInfo, cart, cartOpen, bump, flights, announcement, addItem, setQty, removeItem, refreshCart, resetCart, forgetCart]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Top-level categories (with nested children) for nav/footer/tiles. Cached, refreshed by live events. */
export function useCategories() {
  const { items, loading, error } = useCategoryTree(2);
  return { categories: items, loading, error };
}
