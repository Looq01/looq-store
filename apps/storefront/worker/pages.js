/**
 * One builder per indexable route. Returns { kind, status, meta, body }:
 *   ok       inject meta + body
 *   noshop / closed / notfound   inject a short page (404, 200 noindex, 404)
 *   fallback the API did not give a usable answer: serve the shell exactly as it is
 * Titles follow src/hooks/usePageTitle.js ("Page — Store") so the page says the same before and after React loads.
 */
import { formatMoney, percentOff } from "../../../packages/shared/src/money.ts";
import { DEFAULT_PAGES, DEFAULT_STOREFRONT } from "../../../packages/shared/src/storefront.ts";
import { formatCopy, oneLine } from "../src/lib/text.js";
import { findVariant, initialSelection } from "../src/lib/options.js";
import { available } from "../src/lib/format.js";
import { ok } from "./api.js";
import { absUrl, breadcrumbLd, breadcrumbNav, encodePath, esc, h1, h2, headTags, link, linkList, markdownHtml, page, para } from "./html.js";

export const PAGE_TITLES = { terms: "Terms & Conditions", privacy: "Privacy Policy", shipping: "Shipping", returns: "Returns & Refunds", about: "About us", contact: "Contact us", faq: "FAQ" };

export const categoryPath = (handle) => `/c/${encodePath(handle)}`;
export const productPath = (handle) => `/product/${encodeURIComponent(handle)}`;

const FALLBACK = { kind: "fallback" };
const list = (v) => (Array.isArray(v) ? v : []);

function simple(kind, status, title, message, extra = "") {
  return { kind, status, noindex: true, head: headTags({ title, description: message, noindex: true }), body: page([h1(title.split(" — ")[0]), para(message), extra]) };
}

export const notFoundPage = (store, what = "Page not found") =>
  simple("notfound", 404, store ? `${what} — ${store}` : what, "The page you're looking for doesn't exist or has moved.", `<p>${link("/", "Back to home")}</p>`);

/** Who is this shop? Answers { shop } or a finished page (unknown shop, not open, API trouble). */
export async function loadShop(ctx) {
  const r = await ctx.api("/api/tenant/public");
  if (ok(r) && r.data.slug) return { shop: r.data, name: String(r.data.name || r.data.slug), noindex: ctx.demo || !!r.data.sampleData || r.data.slug === "demo" };
  if (r.status === 404 && r.code === "tenant_not_found") return { done: simple("noshop", 404, "There's no shop here", `Nobody has a shop at ${ctx.host}.`, `<p>${link("https://looqstore.com/", "Open your own shop")}</p>`) };
  if (r.status === 403 && r.code === "shop_not_open") return { done: simple("closed", 200, "This shop is opening soon", `The owner is still setting up ${ctx.host}. Please check back a little later.`) };
  return { done: FALLBACK };
}

/** A 404 for a product or category only counts when the catalogue is actually readable: a broken sheet must not de-index a shop. */
async function reallyMissing(ctx, shop) {
  if (shop.backend === "medusa") return false; // the browser reads Medusa directly: our copy is not the authority
  const r = await ctx.api("/api/products?limit=1");
  return ok(r) && r.headers.get("x-catalog-live") !== "false";
}

const firstImage = (ctx, items) => {
  for (const p of items) { const u = absUrl(p.images?.[0], ctx.origin); if (u.startsWith("https://")) return u; }
  return "";
};

function productList(ctx, items) {
  if (!items.length) return "";
  return `<ul style="display:grid;grid-template-columns:repeat(auto-fill,minmax(10rem,1fr));gap:1rem;list-style:none;padding:0">${items
    .map((p) => {
      const img = absUrl(p.images?.[0], ctx.origin);
      const soldOut = !list(p.variants).some(available);
      return `<li><a href="${esc(productPath(p.handle))}" style="color:inherit;text-decoration:none">${img ? `<img src="${esc(img)}" alt="" loading="lazy" style="width:100%;aspect-ratio:3/4;object-fit:cover" />` : ""}<span style="display:block">${p.brand ? `${esc(p.brand)} · ` : ""}${esc(p.title)}</span><span style="display:block;font-weight:600">${esc(formatMoney(p.price, p.currency))}${soldOut ? " · Out of stock" : ""}</span></a></li>`;
    })
    .join("")}</ul>`;
}

const footerNav = (extra = []) =>
  linkList([{ href: "/", name: "Home" }, { href: "/shop", name: "All products" }, { href: "/categories", name: "All categories" }, ...extra, { href: "/p/privacy", name: "Privacy policy" }, { href: "/p/terms", name: "Terms of service" }], "Shop links");

async function home(ctx, shop) {
  const [sf, products, tree] = await Promise.all([ctx.api("/api/storefront"), ctx.api("/api/products?sort=newest&limit=12"), ctx.api("/api/categories/tree?depth=0")]);
  if (!ok(sf) || !ok(products)) return FALLBACK;
  const cfg = sf.data;
  // the same hero choice as mergeConfig (StoreProvider) + Hero.jsx
  const hero = cfg.hero || {};
  const stock = !hero.title || hero.title === DEFAULT_STOREFRONT.hero.title;
  const section = list(cfg.home?.sections).find((s) => s?.type === "hero" && s.enabled !== false);
  const slide = list(section?.props?.slides).find((s) => s?.title);
  const title = slide?.title || (stock ? "Find something you'll love" : hero.title);
  const subtitle = slide ? slide.subtitle : stock ? "Fresh arrivals and great prices, delivered to your door." : hero.subtitle;
  const items = list(products.data.items);
  const cats = list(tree.data?.items).map((c) => ({ href: categoryPath(c.handle), name: c.name }));
  const tagline = cfg.tagline && cfg.tagline !== DEFAULT_STOREFRONT.tagline ? cfg.tagline : "";
  const description = oneLine(`${shop.name}: ${tagline || `shop online${cats.length ? ` for ${cats.slice(0, 4).map((c) => c.name).join(", ")}` : ""}.`}`, 160);
  const image = [hero.imageUrl, cfg.logoUrl].map((v) => absUrl(v, ctx.origin)).find((u) => u.startsWith("https://")) || firstImage(ctx, items);
  return {
    kind: "ok",
    head: headTags({ title: shop.name, description, canonical: `${ctx.origin}/`, image, siteName: shop.name }),
    body: page([
      `<p><strong>${esc(shop.name)}</strong></p>`,
      h1(title),
      para(subtitle),
      tagline ? para(tagline) : "",
      cats.length ? h2("Shop by category") + linkList(cats, "Categories") : "",
      items.length ? h2("New arrivals") + productList(ctx, items) : "",
      footerNav(),
    ]),
  };
}

async function shopAll(ctx, shop) {
  const products = await ctx.api("/api/products?limit=24");
  if (!ok(products)) return FALLBACK;
  const items = list(products.data.items);
  const total = Number(products.data.total) || items.length;
  const cats = list(products.data.categories).map((c) => c.name).slice(0, 4);
  const crumbs = [{ href: "/", name: "Home" }, { path: "/shop", name: "Shop" }];
  return {
    kind: "ok",
    head: headTags({ title: `Shop — ${shop.name}`, description: oneLine(`All products at ${shop.name}${cats.length ? `: ${cats.join(", ")}` : ""}.`, 160), canonical: `${ctx.origin}/shop`, image: firstImage(ctx, items), siteName: shop.name, ld: [breadcrumbLd(crumbs, ctx.origin)] }),
    body: page([breadcrumbNav(crumbs), h1("All products"), para(`${total} ${total === 1 ? "result" : "results"}`), productList(ctx, items), footerNav()]),
  };
}

async function category(ctx, shop, route) {
  const info = await ctx.api(`/api/category?handle=${encodeURIComponent(route.handle)}`);
  if (info.status === 404 && info.code === "category_not_found") return (await reallyMissing(ctx, shop)) ? notFoundPage(shop.name, "Category not found") : FALLBACK;
  if (!ok(info) || !info.data.category) return FALLBACK;
  const { category: cat, breadcrumb, children } = info.data;
  const products = await ctx.api(`/api/products?category=${encodeURIComponent(cat.handle)}&limit=24`);
  if (!ok(products)) return FALLBACK;
  const items = list(products.data.items);
  const total = Number(products.data.total) || items.length;
  const path = categoryPath(cat.handle);
  const crumbs = [{ href: "/", name: "Home" }, ...list(breadcrumb).map((b, i, a) => (i < a.length - 1 ? { href: categoryPath(b.handle), name: b.name } : { path: categoryPath(b.handle), name: b.name }))];
  const trail = list(breadcrumb).map((b) => b.name).join(" › ") || cat.name;
  return {
    kind: "ok",
    head: headTags({ title: `${cat.name} — ${shop.name}`, description: oneLine(`Shop ${trail} at ${shop.name}. ${total} ${total === 1 ? "product" : "products"}.`, 160), canonical: `${ctx.origin}${path}`, image: absUrl(cat.image, ctx.origin) || firstImage(ctx, items), siteName: shop.name, ld: [breadcrumbLd(crumbs, ctx.origin)] }),
    body: page([
      breadcrumbNav(crumbs),
      h1(cat.name),
      para(`${total} ${total === 1 ? "result" : "results"}`),
      linkList(list(children).map((c) => ({ href: categoryPath(c.handle), name: c.name })), "Subcategories"),
      productList(ctx, items),
      footerNav(),
    ]),
  };
}

async function categories(ctx, shop) {
  const tree = await ctx.api("/api/categories/tree?depth=2");
  if (!ok(tree)) return FALLBACK;
  const nest = (items) => (list(items).length ? `<ul>${items.map((c) => `<li>${link(categoryPath(c.handle), c.name)}${nest(c.children)}</li>`).join("")}</ul>` : "");
  const crumbs = [{ href: "/", name: "Home" }, { path: "/categories", name: "All categories" }];
  const names = list(tree.data.items).map((c) => c.name);
  return {
    kind: "ok",
    head: headTags({ title: `All categories — ${shop.name}`, description: oneLine(`Browse every category at ${shop.name}${names.length ? `: ${names.join(", ")}` : ""}.`, 160), canonical: `${ctx.origin}/categories`, siteName: shop.name, ld: [breadcrumbLd(crumbs, ctx.origin)] }),
    body: page([breadcrumbNav(crumbs), h1("All categories"), nest(tree.data.items), footerNav()]),
  };
}

async function product(ctx, shop, route) {
  const r = await ctx.api(`/api/products/${encodeURIComponent(route.handle)}`);
  if (r.status === 404 && r.code === "product_not_found") return (await reallyMissing(ctx, shop)) ? notFoundPage(shop.name, "Product not found") : FALLBACK;
  if (!ok(r) || !r.data.handle || !r.data.title) return FALLBACK;
  const p = r.data;
  const variants = list(p.variants);
  const prod = { ...p, variants, options: list(p.options) };
  const variant = variants.length ? findVariant(prod, initialSelection(prod)) : null; // what the page shows first
  const path = productPath(p.handle);
  const url = `${ctx.origin}${path}`;
  const currency = p.currency;
  const inStock = variants.some(available);
  const images = list(p.images).map((i) => absUrl(i, ctx.origin)).filter(Boolean);
  const description = p.seoDescription || oneLine(p.shortDescription || p.description, 160) || `${p.title} from ${shop.name}.`;

  // category crumbs, derived as ProductDetail.jsx derives them
  const names = list(p.categoryPath).length ? p.categoryPath : p.category ? [p.category] : [];
  const parts = String(p.categoryHandle || "").split("/").filter(Boolean);
  const cats = names.map((name, i) => {
    const handle = parts.length === names.length ? parts.slice(0, i + 1).join("/") : i === names.length - 1 ? p.categoryHandle : "";
    return handle ? { href: categoryPath(handle), name } : null;
  }).filter(Boolean);
  const crumbs = [{ href: "/", name: "Home" }, ...cats, { path, name: p.title }];

  const prices = variants.map((v) => v.price).filter((n) => Number.isFinite(n));
  const availability = `https://schema.org/${inStock ? "InStock" : "OutOfStock"}`;
  let offers;
  if (prices.length && currency) {
    const low = Math.min(...prices), high = Math.max(...prices);
    offers = low === high
      ? { "@type": "Offer", url, price: low, priceCurrency: currency, availability }
      : { "@type": "AggregateOffer", url, lowPrice: low, highPrice: high, offerCount: prices.length, priceCurrency: currency, availability };
  }
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.title,
    description: oneLine(p.description || p.shortDescription || "", 5000) || undefined,
    image: images.length ? images : undefined,
    sku: variant?.sku || undefined,
    brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
    category: names.join(" > ") || undefined,
    offers,
  };

  const off = variant ? percentOff(variant.price, variant.compareAtPrice) : 0;
  const inr = currency === "INR";
  const stockLine = !variant || !available(variant) ? "Out of stock" : variant.stock !== null && variant.stock !== undefined && variant.stock <= 5 ? `Only ${variant.stock} left` : "In stock";
  const attrs = Object.entries(p.attributes || {}).filter(([, v]) => v);
  const specs = [
    ["Brand", p.brand], ["Type", p.productType], ["Gender", p.gender], ["Material", p.material], ["Care", p.care],
    ["Country of origin", p.originCountry], ...attrs.filter(([k]) => !/^(brand|material|care|country of origin)$/i.test(k)), ["SKU", variant?.sku],
  ].filter(([, v]) => v);
  const about = formatCopy(p.description);

  return {
    kind: "ok",
    head: headTags({ title: `${p.seoTitle || p.title} — ${shop.name}`, description, canonical: url, image: images.find((u) => u.startsWith("https://")) || "", type: "product", siteName: shop.name, ld: [ld, breadcrumbLd(crumbs, ctx.origin)] }),
    body: page([
      breadcrumbNav(crumbs),
      p.brand ? `<p>${esc(p.brand)}</p>` : "",
      h1(p.title),
      para(formatCopy(p.shortDescription || p.subtitle)),
      variant ? `<p><strong style="font-size:1.5rem">${esc(formatMoney(variant.price, currency))}</strong>${off > 0 ? ` <s>${inr ? "MRP " : ""}${esc(formatMoney(variant.compareAtPrice, currency))}</s> (${off}% OFF)` : ""}</p>` : para("Unavailable"),
      inr ? para("inclusive of all taxes") : "",
      `<p><strong>${esc(stockLine)}</strong></p>`,
      prod.options.length ? `<ul>${prod.options.map((o) => `<li>${esc(o.name)}: ${esc(list(o.values).join(", "))}</li>`).join("")}</ul>` : "",
      images.slice(0, 4).map((src, i) => `<img src="${esc(src)}" alt="${esc(p.title)}"${i ? ' loading="lazy"' : ""} style="max-width:min(100%,24rem);height:auto;margin:0 .5rem .5rem 0;vertical-align:top" />`).join(""),
      para(`Sold by ${p.sellerName || shop.name}`),
      about ? h2("About this product") + para(about) : "",
      specs.length ? h2("Specifications") + `<table><tbody>${specs.map(([k, v]) => `<tr><th scope="row" style="text-align:left;padding-right:1rem">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>` : "",
      footerNav([{ href: "/p/returns", name: "Returns policy" }]),
    ]),
  };
}

/** The default text a shop shows when its owner wrote none (defaultBody in src/pages/StaticPage.jsx). */
function defaultMarkdown(key, cfg) {
  const c = cfg.contact || {};
  if (key === "about") return `# About {{store_name}}${cfg.tagline && cfg.tagline !== DEFAULT_STOREFRONT.tagline ? "\n\n{{tagline}}" : ""}\n\n[Browse the shop](/shop)`;
  let md = DEFAULT_PAGES[key];
  if (!c.email) md = md.replaceAll(" at {{contact_email}}", "");
  if (key === "contact" && !c.email && !c.phone && !c.address) md += "\n\nContact details haven't been added yet. For an order you've already placed, use [Track order](/track).";
  return md;
}

async function staticPage(ctx, shop, route) {
  const key = route.key;
  if (!Object.prototype.hasOwnProperty.call(PAGE_TITLES, key)) return notFoundPage(shop.name);
  const sf = await ctx.api("/api/storefront");
  if (!ok(sf)) return FALLBACK;
  const cfg = sf.data;
  const own = cfg.pages?.[key];
  const c = cfg.contact || {};
  const md = typeof own === "string" && own.trim() ? own : defaultMarkdown(key, cfg);
  const { html, summary } = markdownHtml(md, { store_name: shop.name, tagline: cfg.tagline, contact_email: c.email, contact_phone: c.phone, contact_address: c.address, contact_hours: c.hours, site_url: ctx.origin });
  const heading = /^\s*#\s+\S/.test(md) ? "" : h1(PAGE_TITLES[key]);
  return {
    kind: "ok",
    head: headTags({ title: `${PAGE_TITLES[key]} — ${shop.name}`, description: oneLine(`${PAGE_TITLES[key]} of ${shop.name}. ${summary}`, 160), canonical: `${ctx.origin}/p/${key}`, siteName: shop.name }),
    body: page([heading, html, footerNav()]),
  };
}

const BUILDERS = { home, shop: shopAll, category, categories, product, static: staticPage };

export async function buildPage(ctx, route) {
  const found = await loadShop(ctx);
  if (found.done) return found.done;
  const { shop, name, noindex } = found;
  const info = { ...shop, name };
  if (route.name === "private") {
    // nothing to pre-render: a title, and React does the rest
    return { kind: "ok", private: true, noindex: true, head: headTags({ title: `${route.title} — ${name}`, noindex }), body: "" };
  }
  const out = await BUILDERS[route.name](ctx, info, route);
  if (out.kind === "ok" && noindex) return { ...out, noindex: true, head: `${out.head}\n<meta name="robots" content="noindex" />` };
  return out;
}
