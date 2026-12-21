/**
 * "medusa" backend: talks straight to a Medusa v2 Store API (`/store/*`, `/auth/customer/*`) with the public publishable key
 * (header `x-publishable-api-key`). The same adapter also works against OUR server's read-only `/store/*` mirror
 * (same response shapes), which is what a catalogue-only tenant uses.
 *
 * Medusa JSON <-> shared types (@looq-store/shared types.ts):
 *  - prices are major units (v2): `variants[].calculated_price.calculated_amount` (+ `original_amount` => compareAt)
 *  - options: `product.options[].values[]` + `variants[].options[]` (matched by option id)
 *  - categories: Medusa handles are single segments; we build slash paths from the tree (/c/a/b) and index them once
 *  - metadata keys (brand, short_description, seller_name, seller_description, related_handles, ...) feed the richer product fields
 * Medusa cannot compute facets, so `caps.facets` is false and the UI hides the groups it cannot serve.
 */
import { ApiError, qs, rawRequest, setOrderToken, storage } from "./http";
import { getMedusaToken, setMedusaToken } from "./session";

const PRODUCT_FIELDS = "*variants.calculated_price,+variants.inventory_quantity,*images,+metadata,+tags,*categories";
const CART_KEY = "looq.medusa.cartId";
const ORDERS_KEY = "looq.medusa.orders";
const RESERVED_META = new Set([
  "brand", "short_description", "shortdescription", "seller", "seller_name", "sellername", "seller_description", "sellerdescription",
  "related_handles", "relatedhandles", "gender", "rating", "rating_count", "ratingcount", "popularity", "sponsored", "featured", "is_featured",
  "care", "material", "origin_country", "origincountry", "seo_title", "seo_description", "colour", "color",
]);

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const str = (v) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const titleCase = (s) => String(s).replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
const listFrom = (v) => (Array.isArray(v) ? v.map(str).filter(Boolean) : typeof v === "string" ? v.split(",").map((x) => x.trim()).filter(Boolean) : []);

function meta(md) {
  const out = {};
  for (const [k, v] of Object.entries(md || {})) out[k.toLowerCase().replace(/[\s-]/g, "_")] = v;
  return out;
}

export function createMedusa({ baseUrl, publishableKey, tenant } = {}) {
  const base = String(baseUrl || "").replace(/\/+$/, "");

  async function m(method, path, { query, body, auth = true, signal, timeoutMs, headers: extra } = {}) {
    const headers = { ...extra };
    if (publishableKey) headers["x-publishable-api-key"] = publishableKey;
    const token = getMedusaToken();
    if (auth && token) headers.Authorization = `Bearer ${token}`;
    return rawRequest(method, `${base}${path}${qs(query, { bracket: true })}`, { body, headers, signal, timeoutMs, credentials: "omit" });
  }

  /* ---------- region (needed for prices) ---------- */
  let regionP = null;
  const region = () => {
    if (!regionP) {
      regionP = m("GET", "/store/regions", { query: { limit: 50 } })
        .then((r) => {
          const list = r?.regions || [];
          const want = String(import.meta.env.VITE_CURRENCY || "").toLowerCase();
          const pick = list.find((x) => x.currency_code === want) || list[0];
          if (!pick) throw new ApiError({ status: 503, code: "no_region", message: "This store isn't fully set up yet (no sales region)." });
          return pick;
        })
        .catch((e) => { regionP = null; throw e; });
    }
    return regionP;
  };
  const currencyOf = (r) => String(r?.currency_code || "inr").toUpperCase();

  /* ---------- categories: flatten the tree once, give every node a slash path ---------- */
  let catP = null;
  let catAt = 0;
  async function catIndex() {
    if (catP && Date.now() - catAt < 300000) return catP;
    catAt = Date.now();
    catP = m("GET", "/store/product-categories", { query: { parent_category_id: "null", include_descendants_tree: true, limit: 1000 } })
      .then((r) => buildIndex(r?.product_categories || []))
      .catch(() => { catP = null; return buildIndex([]); });
    return catP;
  }
  function buildIndex(roots) {
    const byId = new Map();
    const walk = (n) => {
      if (!n || byId.has(n.id)) return;
      byId.set(n.id, n);
      (n.category_children || []).forEach(walk);
    };
    roots.forEach(walk);
    const pathOf = (n, seen = new Set()) => {
      if (String(n.handle || "").includes("/")) return n.handle;
      const parent = n.parent_category_id && byId.get(n.parent_category_id);
      if (!parent || seen.has(n.id)) return n.handle || n.id;
      seen.add(n.id);
      return `${pathOf(parent, seen)}/${n.handle || n.id}`;
    };
    const nodes = new Map();
    for (const n of byId.values()) {
      nodes.set(n.id, {
        id: n.id,
        handle: pathOf(n),
        name: n.name || n.handle,
        parentId: n.parent_category_id && byId.has(n.parent_category_id) ? n.parent_category_id : null,
        rank: num(n.rank),
        productCount: undefined,
        image: str(n.metadata?.image) || undefined,
        hasChildren: false,
        _kids: [],
      });
    }
    for (const n of nodes.values()) if (n.parentId) { const p = nodes.get(n.parentId); p._kids.push(n); p.hasChildren = true; }
    const sort = (a) => a.sort((x, y) => x.rank - y.rank || x.name.localeCompare(y.name));
    for (const n of nodes.values()) sort(n._kids);
    const byHandle = new Map([...nodes.values()].map((n) => [n.handle, n]));
    const top = sort([...nodes.values()].filter((n) => !n.parentId));
    const names = (n) => { const out = []; for (let c = n; c; c = c.parentId ? nodes.get(c.parentId) : null) out.unshift(c.name); return out; };
    const descendants = (n) => [n.id, ...n._kids.flatMap(descendants)];
    return { nodes, byHandle, top, names, descendants };
  }
  const outCat = (n, depth = 0) => {
    const { _kids, ...rest } = n;
    return { ...rest, ...(depth > 0 && _kids.length ? { children: _kids.map((k) => outCat(k, depth - 1)) } : {}) };
  };

  /* ---------- product mapping ---------- */
  function mapProduct(p, idx, fallbackCurrency) {
    const md = meta(p.metadata);
    const optTitle = new Map((p.options || []).map((o) => [o.id, o.title]));
    const options = (p.options || []).map((o) => ({ name: o.title, values: [...new Set((o.values || []).map((v) => v.value))] }));
    const variants = (p.variants || []).map((v) => {
      const opts = {};
      for (const ov of v.options || []) {
        const name = ov.option?.title || optTitle.get(ov.option_id);
        if (name) opts[name] = ov.value;
      }
      const cp = v.calculated_price;
      const price = num(cp?.calculated_amount);
      const was = num(cp?.original_amount);
      const tracked = v.manage_inventory !== false && !v.allow_backorder && v.inventory_quantity !== undefined && v.inventory_quantity !== null;
      return {
        id: v.id,
        sku: v.sku || undefined,
        label: Object.values(opts).join(" / ") || v.title || "Default",
        options: opts,
        price,
        compareAtPrice: was > price ? was : undefined,
        stock: tracked ? Math.max(0, num(v.inventory_quantity)) : null,
        weightGrams: v.weight ? num(v.weight) : undefined,
        currency: cp?.currency_code,
      };
    });
    const priced = variants.filter((v) => v.price > 0);
    const low = (priced.length ? priced : variants).reduce((a, v) => (a && a.price <= v.price ? a : v), null);
    const currency = String(variants.find((v) => v.currency)?.currency || fallbackCurrency || "INR").toUpperCase();
    const stocks = variants.map((v) => v.stock);
    const stock = stocks.some((s) => s === null) ? null : stocks.reduce((t, s) => t + s, 0);

    // deepest assigned category wins
    const cats = (p.categories || []).map((c) => idx.nodes.get(c.id) || { id: c.id, handle: c.handle, name: c.name, parentId: null });
    const leaf = cats.sort((a, b) => (idx.names(b).length || 0) - (idx.names(a).length || 0))[0];
    const attributes = {};
    for (const [k, v] of Object.entries(md)) {
      if (RESERVED_META.has(k)) continue;
      if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") attributes[titleCase(k.replace(/^attr_/, ""))] = String(v);
    }
    const images = [p.thumbnail, ...(p.images || []).map((i) => i.url)].filter(Boolean);
    const compareAt = low?.compareAtPrice;
    const mdColour = str(md.colour || md.color);
    if (mdColour && !attributes.Colour && !options.some((o) => /^colou?r$/i.test(o.name))) attributes.Colour = mdColour;

    return {
      id: p.id,
      handle: p.handle || p.id,
      title: p.title,
      description: p.description || "",
      subtitle: p.subtitle || undefined,
      shortDescription: str(md.short_description) || undefined,
      brand: str(md.brand) || undefined,
      sellerName: str(md.seller_name || md.seller) || undefined,
      sellerDescription: str(md.seller_description) || undefined,
      originCountry: str(p.origin_country || md.origin_country) || undefined,
      relatedHandles: listFrom(md.related_handles),
      category: leaf?.name || "",
      categoryPath: leaf ? (leaf.parentId !== undefined && idx.nodes.has(leaf.id) ? idx.names(leaf) : [leaf.name]) : [],
      categoryHandle: leaf?.handle || "",
      collections: p.collection?.title ? [p.collection.title] : [],
      productType: p.type?.value || undefined,
      gender: str(md.gender) || undefined,
      rating: md.rating !== undefined ? num(md.rating) : undefined,
      ratingCount: md.rating_count !== undefined ? num(md.rating_count) : undefined,
      popularity: md.popularity !== undefined ? num(md.popularity) : undefined,
      discountPercent: compareAt && low ? Math.round(((compareAt - low.price) / compareAt) * 100) : 0,
      sponsored: md.sponsored === true || md.sponsored === "true" || undefined,
      tags: (p.tags || []).map((t) => t.value).filter(Boolean),
      status: p.status === "draft" ? "draft" : "active",
      images,
      options,
      variants: variants.map(({ currency: _c, ...v }) => v),
      currency,
      price: low?.price ?? 0,
      compareAtPrice: compareAt,
      stock,
      material: str(p.material || md.material) || undefined,
      care: str(md.care) || undefined,
      seoTitle: str(md.seo_title) || undefined,
      seoDescription: str(md.seo_description) || undefined,
      attributes,
      isFeatured: md.featured === true || md.is_featured === true || undefined,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    };
  }

  const ORDER = { newest: "-created_at", relevance: undefined };

  async function listProducts(q = {}, o = {}) {
    const [reg, idx] = await Promise.all([region(), catIndex()]);
    const limit = Math.max(1, Math.min(60, num(q.limit, 24)));
    const offset = q.cursor ? Math.max(0, num(q.cursor)) : q.page ? Math.max(0, (num(q.page, 1) - 1) * limit) : 0;
    const query = { limit, offset, region_id: reg.id, fields: PRODUCT_FIELDS };
    if (q.q) query.q = q.q;
    if (ORDER[q.sort]) query.order = ORDER[q.sort];
    if (q.category) {
      const node = idx.byHandle.get(q.category) || [...idx.nodes.values()].find((n) => n.handle.endsWith(`/${q.category}`) || n.handle === q.category);
      if (!node) return { items: [], total: 0, page: 1, limit, nextCursor: null, categories: [] };
      query.category_id = idx.descendants(node);
    }
    if (q.collection) {
      const cols = await collectionsRaw();
      const c = cols.find((x) => x.handle === q.collection || x.id === q.collection || x.title === q.collection);
      if (!c) return { items: [], total: 0, page: 1, limit, nextCursor: null, categories: [] };
      query.collection_id = [c.id];
    }
    const ids = Array.isArray(q.ids) ? q.ids : typeof q.ids === "string" && q.ids ? q.ids.split(",").map((s) => s.trim()).filter(Boolean) : [];
    if (ids.length) {
      const byId = ids.filter((x) => x.startsWith("prod_"));
      const byHandle = ids.filter((x) => !x.startsWith("prod_"));
      const [a, ...rest] = await Promise.all([
        byId.length ? m("GET", "/store/products", { query: { ...query, id: byId, limit: Math.max(limit, byId.length), offset: 0 }, signal: o.signal }) : null,
        ...byHandle.map((h) => m("GET", "/store/products", { query: { ...query, handle: h, limit: 1, offset: 0 }, signal: o.signal })),
      ]);
      const raw = [...(a?.products || []), ...rest.flatMap((r) => r?.products || [])];
      const items = raw.map((p) => mapProduct(p, idx, currencyOf(reg)));
      const order = new Map(ids.map((x, i) => [x, i]));
      items.sort((x, y) => (order.get(x.id) ?? order.get(x.handle) ?? 99) - (order.get(y.id) ?? order.get(y.handle) ?? 99));
      return { items, total: items.length, page: 1, limit, nextCursor: null, categories: [] };
    }
    const r = await m("GET", "/store/products", { query, signal: o.signal });
    const items = (r?.products || []).map((p) => mapProduct(p, idx, currencyOf(reg)));
    const total = num(r?.count, items.length);
    const next = offset + items.length < total && items.length > 0 ? String(offset + items.length) : null;
    return { items, total, page: Math.floor(offset / limit) + 1, limit, nextCursor: next, categories: [] };
  }

  let colP = null;
  const collectionsRaw = () => {
    if (!colP) colP = m("GET", "/store/collections", { query: { limit: 100 } }).then((r) => r?.collections || []).catch(() => { colP = null; return []; });
    return colP;
  };

  /* ---------- cart ---------- */
  let lastCart = null; // raw Medusa cart, used to find line ids by variant
  const cartId = () => storage.get(CART_KEY);
  const rememberCart = (c) => { if (c?.id) storage.set(CART_KEY, c.id); lastCart = c; return c; };
  const forgetCart = () => { storage.del(CART_KEY); lastCart = null; };

  const emptyCart = (currency = "INR") => ({ id: "", lines: [], itemCount: 0, subtotal: 0, shipping: 0, total: 0, currency });
  function mapCart(c) {
    if (!c) return emptyCart();
    const lines = (c.items || []).map((i) => {
      const unit = num(i.unit_price);
      return {
        productId: i.product_id || "",
        variantId: i.variant_id || i.id,
        qty: num(i.quantity, 1),
        title: i.product_title || i.title || "",
        handle: i.product_handle || i.product_id || "",
        image: i.thumbnail || undefined,
        variantLabel: i.variant_title && i.variant_title !== "Default variant" ? i.variant_title : undefined,
        unitPrice: unit,
        compareAtPrice: num(i.compare_at_unit_price) > unit ? num(i.compare_at_unit_price) : undefined,
        lineTotal: i.total !== undefined ? num(i.total) : unit * num(i.quantity, 1),
        available: true,
        maxQty: null,
      };
    });
    const subtotal = c.item_subtotal !== undefined ? num(c.item_subtotal) : lines.reduce((t, l) => t + l.unitPrice * l.qty, 0);
    const shipping = num(c.shipping_total);
    return {
      id: c.id,
      lines,
      itemCount: lines.reduce((t, l) => t + l.qty, 0),
      subtotal,
      shipping,
      total: c.total !== undefined ? num(c.total) : subtotal + shipping,
      currency: String(c.currency_code || "inr").toUpperCase(),
    };
  }

  async function fetchCart(id) {
    const r = await m("GET", `/store/carts/${encodeURIComponent(id)}`);
    return r?.cart;
  }
  async function ensureCart() {
    const id = cartId();
    if (id) {
      try {
        const c = await fetchCart(id);
        if (c && !c.completed_at) return rememberCart(c);
      } catch (e) { if (e.status !== 404 && e.status !== 400) throw e; }
      forgetCart();
    }
    const reg = await region();
    const r = await m("POST", "/store/carts", { body: { region_id: reg.id } });
    return rememberCart(r.cart);
  }
  const lineFor = (cart, variantId) => (cart?.items || []).find((i) => i.variant_id === variantId || i.id === variantId);

  const stockError = (e) => (/inventory|stock|available/i.test(e?.message || "") ? new ApiError({ status: 409, code: "out_of_stock", message: e.message }) : e);

  /* ---------- orders ---------- */
  const readOrders = () => { try { return JSON.parse(storage.get(ORDERS_KEY) || "{}") || {}; } catch { return {}; } };
  function saveOrder(order, contact) {
    const all = readOrders();
    all[order.id] = { order, contact: String(contact || "").toLowerCase() };
    const keys = Object.keys(all);
    if (keys.length > 20) delete all[keys[0]];
    storage.set(ORDERS_KEY, JSON.stringify(all));
    setOrderToken(order.id, "local");
  }
  const FULFIL = { delivered: "delivered", partially_delivered: "shipped", shipped: "shipped", partially_shipped: "shipped", fulfilled: "processing", partially_fulfilled: "processing", canceled: "cancelled" };
  const PAY = { captured: "paid", partially_captured: "paid", refunded: "refunded", partially_refunded: "paid", canceled: "failed" };
  function mapOrder(o) {
    const items = (o.items || []).map((i) => ({
      productId: i.product_id || "", variantId: i.variant_id || i.id, sku: i.variant_sku || undefined,
      title: i.product_title || i.title || "", variantLabel: i.variant_title && i.variant_title !== "Default variant" ? i.variant_title : undefined,
      image: i.thumbnail || undefined, qty: num(i.quantity, 1), unitPrice: num(i.unit_price), lineTotal: i.total !== undefined ? num(i.total) : num(i.unit_price) * num(i.quantity, 1),
    }));
    const a = o.shipping_address || {};
    const paymentStatus = PAY[o.payment_status] || "unpaid";
    let status = o.status === "canceled" ? "cancelled" : FULFIL[o.fulfillment_status] || "pending";
    if (status === "pending" && paymentStatus === "paid") status = "paid";
    return {
      id: o.id,
      number: String(o.display_id ?? o.id),
      status,
      lines: items,
      address: { fullName: [a.first_name, a.last_name].filter(Boolean).join(" "), city: a.city || "", state: a.province || "", pincode: a.postal_code || "", country: String(a.country_code || "").toUpperCase() },
      paymentMethod: "cod",
      paymentStatus,
      subtotal: o.item_subtotal !== undefined ? num(o.item_subtotal) : items.reduce((t, l) => t + l.lineTotal, 0),
      shipping: num(o.shipping_total),
      total: num(o.total),
      currency: String(o.currency_code || "inr").toUpperCase(),
      delivery: "standard",
      createdAt: o.created_at || new Date().toISOString(),
      updatedAt: o.updated_at || o.created_at || new Date().toISOString(),
    };
  }

  const countryCode = (reg, name) => {
    const list = reg?.countries || [];
    const n = String(name || "").trim().toLowerCase();
    const hit = list.find((c) => [c.iso_2, c.iso_3, c.name, c.display_name].some((x) => String(x || "").toLowerCase() === n));
    return hit?.iso_2 || list[0]?.iso_2 || "in";
  };
  const splitName = (full) => { const [first, ...rest] = String(full || "").trim().split(/\s+/); return { first_name: first || "", last_name: rest.join(" ") }; };
  const userFrom = (c) => ({
    id: c.id, email: c.email, name: [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email, phone: c.phone || undefined,
    role: "customer", emailVerified: true, provider: "medusa", createdAt: c.created_at || new Date().toISOString(),
  });

  /* ---------- auth (Medusa emailpass / google) ---------- */
  const auth = {
    async providers() {
      return { emailPassword: true, google: { enabled: !!tenant?.features?.google }, allowSignups: true, requireEmailVerification: false, passwordRules: { minLength: 8 }, backend: "medusa" };
    },
    async me() {
      if (!getMedusaToken()) return { user: null };
      try {
        const r = await m("GET", "/store/customers/me");
        return { user: r?.customer ? userFrom(r.customer) : null };
      } catch (e) {
        if (e.status === 401 || e.status === 403) { setMedusaToken(""); return { user: null }; }
        throw e;
      }
    },
    async register({ name, email, password }) {
      const { first_name, last_name } = splitName(name);
      let token;
      try {
        token = (await m("POST", "/auth/customer/emailpass/register", { body: { email, password }, auth: false }))?.token;
      } catch (e) {
        if (e.isNetwork || e.status === 429) throw e;
        throw new ApiError({ status: 400, code: "signup_failed", message: "We couldn't create your account. If you already have one, try logging in." });
      }
      // the registration token authorises exactly one call: creating the customer profile
      if (token) await m("POST", "/store/customers", { body: { email, first_name, last_name }, auth: false, headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
      return { ok: true, verificationRequired: false };
    },
    async login({ email, password }) {
      let r;
      try {
        r = await m("POST", "/auth/customer/emailpass", { body: { email, password }, auth: false });
      } catch (e) {
        if (e.status === 401 || e.status === 400) throw new ApiError({ status: 401, code: "invalid_credentials", message: "Incorrect email or password." });
        throw e;
      }
      if (!r?.token) throw new ApiError({ status: 401, code: "invalid_credentials", message: "Incorrect email or password." });
      setMedusaToken(r.token);
      const me = await auth.me();
      if (!me.user) throw new ApiError({ status: 401, code: "invalid_credentials", message: "Incorrect email or password." });
      // attach the guest cart to the account
      const id = cartId();
      if (id) m("POST", `/store/carts/${encodeURIComponent(id)}/customer`).catch(() => {});
      return { user: me.user };
    },
    async logout() { setMedusaToken(""); forgetCart(); },
    async logoutAll() { setMedusaToken(""); forgetCart(); },
    async update({ name, phone }) {
      const body = {};
      if (name !== undefined) Object.assign(body, splitName(name));
      if (phone !== undefined) body.phone = phone;
      const r = await m("POST", "/store/customers/me", { body });
      return { user: userFrom(r.customer) };
    },
    async forgot(email) {
      try { await m("POST", "/auth/customer/emailpass/reset-password", { body: { identifier: email }, auth: false }); } catch (e) { if (e.isNetwork || e.status === 429) throw e; }
      return { ok: true };
    },
    async reset({ token, password, email }) {
      await m("POST", "/auth/customer/emailpass/update", { body: { ...(email ? { email } : {}), password }, auth: false, headers: { Authorization: `Bearer ${token}` } });
      return { ok: true };
    },
    async changePassword() { throw new ApiError({ status: 400, code: "unsupported", message: "Use “Forgot password” to set a new password." }); },
    async verify() { return { ok: true }; },
    async resend() { return { ok: true }; },
    /** Medusa's OAuth flow: ask for the provider URL, then the shopper returns to /auth/callback (see AuthCallback). */
    async googleStart(redirect) {
      const r = await m("POST", "/auth/customer/google", { body: {}, auth: false }).catch(() => m("GET", "/auth/customer/google", { auth: false }));
      const loc = r?.location;
      if (!loc || !/^https:\/\//i.test(loc)) throw new ApiError({ status: 400, code: "unsupported", message: "Google sign-in isn't available right now." });
      try { window.sessionStorage.setItem("looq.oauth.next", redirect || "/"); } catch { /* ignore */ }
      return loc;
    },
    async googleCallback(search) {
      const r = await m("POST", `/auth/customer/google/callback${search}`, { auth: false });
      let token = r?.token;
      if (!token) throw new ApiError({ status: 401, code: "oauth_failed", message: "Google sign-in didn't complete." });
      setMedusaToken(token);
      const me = await m("GET", "/store/customers/me").catch(() => null);
      if (!me?.customer) {
        // first Google login: create the customer, then refresh the token so it carries the new actor
        await m("POST", "/store/customers", { body: {} });
        const fresh = await m("POST", "/auth/token/refresh").catch(() => null);
        if (fresh?.token) setMedusaToken(fresh.token);
      }
      return auth.me();
    },
    async orders() {
      const r = await m("GET", "/store/orders", { query: { limit: 30, order: "-created_at", fields: "*items" } });
      return (r?.orders || []).map(mapOrder);
    },
    hasSession: () => !!getMedusaToken(),
  };

  return {
    kind: "medusa",
    caps: { facets: false, brandFilter: false, sorts: ["relevance", "newest"], live: false, emailRequired: true, localOrders: true, passwordChange: false, ads: true },

    async source() {
      const reg = await region().catch(() => null);
      let providers = [];
      if (reg) {
        const r = await m("GET", "/store/payment-providers", { query: { region_id: reg.id } }).catch(() => null);
        providers = (r?.payment_providers || []).map((p) => p.id);
      }
      // `pp_system_default` is Medusa's manual provider (pay on delivery / bank transfer). Hosted gateways need their own UI.
      const supported = providers.length === 0 || providers.includes("pp_system_default") ? ["cod"] : [];
      return {
        source: "medusa", label: "Medusa", capabilities: { read: true, write: true, realtime: false, catalogEdit: false },
        checkoutEnabled: !!reg && supported.length > 0,
        checkoutDisabledReason: !reg ? "This store isn't fully set up yet." : supported.length ? undefined : "Online payment for this store isn't available in this storefront yet.",
        catalogLive: true, catalogIssues: 0, paymentMethods: supported, currency: currencyOf(reg), freeShippingOver: 0, shippingFlat: 0,
      };
    },

    products: (q, o) => listProducts(q, o || {}),
    async product(idOrHandle, o = {}) {
      const [reg, idx] = await Promise.all([region(), catIndex()]);
      const query = { region_id: reg.id, fields: PRODUCT_FIELDS };
      let p;
      if (String(idOrHandle).startsWith("prod_")) {
        const r = await m("GET", `/store/products/${encodeURIComponent(idOrHandle)}`, { query, signal: o.signal });
        p = r?.product;
      } else {
        const r = await m("GET", "/store/products", { query: { ...query, handle: idOrHandle, limit: 1 }, signal: o.signal });
        p = r?.products?.[0];
      }
      if (!p) throw new ApiError({ status: 404, code: "not_found", message: "We couldn't find that." });
      return mapProduct(p, idx, currencyOf(reg));
    },
    async suggest(q, o = {}) {
      const r = await listProducts({ q, limit: 6 }, o);
      return { items: r.items.map((p) => ({ id: p.id, handle: p.handle, title: p.title, images: p.images.slice(0, 1), price: p.price, currency: p.currency })) };
    },
    async related(idOrHandle, limit = 12, o = {}) {
      const p = await this.product(idOrHandle, o);
      const r = await listProducts({ category: p.categoryHandle || undefined, limit: limit + 1 }, o);
      return { items: r.items.filter((x) => x.id !== p.id).slice(0, limit) };
    },

    async categoryTree(depth = 2) { const idx = await catIndex(); return { items: idx.top.map((n) => outCat(n, depth)) }; },
    async categories(parent, depth = 1) {
      const idx = await catIndex();
      if (!parent || parent === "root") return { items: idx.top.map((n) => outCat(n, depth - 1)) };
      const node = idx.byHandle.get(parent);
      return { items: node ? node._kids.map((n) => outCat(n, depth - 1)) : [] };
    },
    async categorySearch(q, limit = 20) {
      const idx = await catIndex();
      const t = String(q || "").toLowerCase();
      const items = [...idx.nodes.values()].filter((n) => n.name.toLowerCase().includes(t)).slice(0, limit).map((n) => ({ ...outCat(n), path: idx.names(n) }));
      return { items };
    },
    async category(handle) {
      const idx = await catIndex();
      const node = idx.byHandle.get(handle);
      if (!node) throw new ApiError({ status: 404, code: "not_found", message: "We couldn't find that." });
      const crumbs = [];
      for (let c = node; c; c = c.parentId ? idx.nodes.get(c.parentId) : null) crumbs.unshift({ name: c.name, handle: c.handle });
      return { category: outCat(node), breadcrumb: crumbs, children: node._kids.map((n) => outCat(n)) };
    },
    async collections() {
      const cols = await collectionsRaw();
      return { items: cols.map((c) => ({ handle: c.handle || c.id, name: c.title, count: 0 })) };
    },

    async getCart() {
      const id = cartId();
      if (!id) return emptyCart(currencyOf(await region().catch(() => null)));
      try {
        const c = await fetchCart(id);
        if (!c || c.completed_at) { forgetCart(); return emptyCart(); }
        return mapCart(rememberCart(c));
      } catch (e) {
        if (e.status === 404) { forgetCart(); return emptyCart(); }
        throw e;
      }
    },
    async addToCart(_productId, variantId, qty = 1) {
      const cart = await ensureCart();
      const line = lineFor(cart, variantId);
      try {
        const r = line
          ? await m("POST", `/store/carts/${cart.id}/line-items/${line.id}`, { body: { quantity: num(line.quantity) + qty } })
          : await m("POST", `/store/carts/${cart.id}/line-items`, { body: { variant_id: variantId, quantity: qty } });
        return mapCart(rememberCart(r.cart));
      } catch (e) { throw stockError(e); }
    },
    async setCartQty(variantId, qty) {
      const cart = await ensureCart();
      const line = lineFor(cart, variantId);
      if (!line) return mapCart(cart);
      if (qty <= 0) return this.removeFromCart(variantId);
      try {
        const r = await m("POST", `/store/carts/${cart.id}/line-items/${line.id}`, { body: { quantity: qty } });
        return mapCart(rememberCart(r.cart));
      } catch (e) { throw stockError(e); }
    },
    async removeFromCart(variantId) {
      const cart = await ensureCart();
      const line = lineFor(cart, variantId);
      if (!line) return mapCart(cart);
      const r = await m("DELETE", `/store/carts/${cart.id}/line-items/${line.id}`);
      return mapCart(rememberCart(r?.parent || (await fetchCart(cart.id))));
    },
    async clearCart() { forgetCart(); return emptyCart(); },
    async syncCartIdentity() {
      const id = cartId();
      if (id && getMedusaToken()) await m("POST", `/store/carts/${encodeURIComponent(id)}/customer`).catch(() => {});
      return null;
    },

    /** Shipping options for the cart. Saves the address first (Medusa filters options by destination). */
    async deliveryOptions({ address, email } = {}) {
      const cart = await ensureCart();
      if (address) await saveAddress(cart.id, address, email);
      const r = await m("GET", "/store/shipping-options", { query: { cart_id: cart.id } });
      return (r?.shipping_options || []).map((s) => ({
        id: s.id, label: s.name, description: s.type?.description || s.type?.label || "",
        price: num(s.calculated_price?.calculated_amount ?? s.amount), express: /express|priority|same.?day|next.?day/i.test(s.name || ""),
      }));
    },
    async checkout({ address, delivery, paymentMethod }) {
      const cart = await ensureCart();
      if (!(cart.items || []).length) throw new ApiError({ status: 409, code: "empty_cart", message: "Your cart is empty." });
      await saveAddress(cart.id, address, address.email);
      if (!delivery) throw new ApiError({ status: 422, code: "delivery_required", message: "Choose a delivery option." });
      try {
        await m("POST", `/store/carts/${cart.id}/shipping-methods`, { body: { option_id: delivery } });
        const fresh = await fetchCart(cart.id);
        let pc = fresh?.payment_collection;
        if (!pc) pc = (await m("POST", "/store/payment-collections", { body: { cart_id: cart.id } })).payment_collection;
        const provider = paymentMethod === "cod" ? "pp_system_default" : paymentMethod;
        await m("POST", `/store/payment-collections/${pc.id}/payment-sessions`, { body: { provider_id: provider } });
        const done = await m("POST", `/store/carts/${cart.id}/complete`, { timeoutMs: 30000 });
        if (done?.type !== "order" || !done.order) {
          throw new ApiError({ status: 409, code: "checkout_incomplete", message: done?.error?.message || "We couldn't place your order. Please review your cart and try again." });
        }
        const order = mapOrder(done.order);
        order.paymentMethod = paymentMethod === "cod" ? "cod" : "mock";
        saveOrder(order, `${address.email || ""}|${address.phone || ""}`);
        forgetCart();
        return { order, token: "local" };
      } catch (e) {
        if (e instanceof ApiError && e.status === 400 && /payment/i.test(e.message || "")) throw new ApiError({ status: 402, code: "payment_failed", message: e.message });
        throw stockError(e);
      }
    },
    async order(id, o = {}) {
      if (getMedusaToken()) {
        try {
          const r = await m("GET", `/store/orders/${encodeURIComponent(id)}`, { query: { fields: "*items" }, signal: o.signal });
          if (r?.order) return mapOrder(r.order);
        } catch (e) { if (e.isNetwork) throw e; }
      }
      const hit = readOrders()[id];
      if (hit) return hit.order;
      throw new ApiError({ status: 404, code: "not_found", message: FRIENDLY_404 });
    },
    async lookupOrder(orderNumber, contact) {
      const c = String(contact || "").trim().toLowerCase();
      const hit = Object.values(readOrders()).find((x) => String(x.order.number) === String(orderNumber) && c && x.contact.split("|").some((p) => p && p === c));
      if (!hit) throw new ApiError({ status: 404, code: "not_found", message: "We couldn't find an order with those details." });
      setOrderToken(hit.order.id, "local");
      return { order: hit.order, token: "local" };
    },

    auth,
  };

  async function saveAddress(id, address, email) {
    const reg = await region();
    const { first_name, last_name } = splitName(address.fullName);
    const a = {
      first_name, last_name, phone: address.phone, address_1: address.line1, address_2: address.line2 || "",
      city: address.city, province: address.state, postal_code: address.pincode, country_code: countryCode(reg, address.country),
    };
    let mail = email;
    if (!mail && getMedusaToken()) mail = (await auth.me().catch(() => ({}))).user?.email;
    await m("POST", `/store/carts/${id}`, { body: { ...(mail ? { email: mail } : {}), shipping_address: a, billing_address: a } });
  }
}

const FRIENDLY_404 = "We couldn't find that order on this device. Sign in or use “Track order”.";
