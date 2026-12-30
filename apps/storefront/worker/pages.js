/**
 * One builder per indexable route. Returns { kind, status, meta, body }:
 *   ok       inject meta + body
 *   noshop / closed / notfound   inject a short page (404, 200 noindex, 404)
 *   fallback the API did not give a usable answer: serve the shell exactly as it is
 * Titles follow src/hooks/usePageTitle.js ("Page — Store") and the visible text follows the app's own components, so the page
 * says the same before and after React loads. Change a string there, change it here.
 */
import { formatMoney, percentOff } from "../../../packages/shared/src/money.ts";
import { DEFAULT_HOME_SECTIONS, DEFAULT_PAGES, DEFAULT_STOREFRONT } from "../../../packages/shared/src/storefront.ts";
import { STORE_PAGE_TITLES } from "../../../packages/shared/src/types.ts";
import { formatCopy, oneLine } from "../src/lib/text.js";
import { findVariant, initialSelection } from "../src/lib/options.js";
import { available, safeHref } from "../src/lib/format.js";
import { filtersFromParams, paramsFromFilters } from "../src/lib/filters.js";
import { ok } from "./api.js";
import { absUrl, breadcrumbLd, breadcrumbNav, encodePath, esc, h1, h2, headTags, link, linkList, markdownHtml, page, pager, para } from "./html.js";
import { homeTitle } from "./title.js";

export const PAGE_TITLES = STORE_PAGE_TITLES;
/** Products per listing page: PAGE_SIZE in src/hooks/useInfiniteProducts.js. */
export const PAGE_SIZE = 24;

/**
 * The ?page=N a listing URL asks for. A sorted or filtered URL (and a junk value) is page 1: it shows the plain list and stays
 * canonical to it.
 */
export function pageNumber(search, route) {
  if (!search || (route.name !== "shop" && route.name !== "category")) return 1;
  // on /c/... the category comes from the path, so ?category= is not a filter there
  if (paramsFromFilters(filtersFromParams(search), { withCategory: route.name === "shop" }).toString()) return 1;
  const raw = search.get("page") || "";
  return /^[1-9]\d{0,5}$/.test(raw) ? Number(raw) : 1;
}

export const categoryPath = (handle) => `/c/${encodePath(handle)}`;
export const productPath = (handle) => `/product/${encodeURIComponent(handle)}`;

const FALLBACK = { kind: "fallback" };
const list = (v) => (Array.isArray(v) ? v : []);

function simple(kind, status, title, message, extra = "") {
  return { kind, status, noindex: true, head: headTags({ title, description: message, noindex: true }), body: page([h1(title.split(" — ")[0]), para(message), extra]) };
}

export const notFoundPage = (store, what = "Page not found", message = "The page you're looking for doesn't exist or has moved.", back = ["/", "Back to home"]) =>
  simple("notfound", 404, store ? `${what} — ${store}` : what, message, `<p>${link(...back)}</p>`);

/** Where the owner of this address signs in: <shop>-admin.<platform domain>, or the log-in box on the platform site. */
function ownerLogin(ctx) {
  const domain = ctx.platformDomain || "looqstore.com";
  const label = ctx.host.endsWith(`.${domain}`) ? ctx.host.slice(0, -(domain.length + 1)) : "";
  return label && !label.includes(".") ? `https://${label}-admin.${domain}/` : `https://${domain}/?login=1`;
}

/** Who is this shop? Answers { shop } or a finished page (unknown shop, not open, API trouble). */
export async function loadShop(ctx) {
  const r = await ctx.api("/api/tenant/public");
  if (ok(r) && r.data.slug) return { shop: r.data, name: String(r.data.name || r.data.slug), noindex: ctx.demo || !!r.data.sampleData || r.data.slug === "demo" };
  if (r.status === 404 && r.code === "tenant_not_found") return { done: simple("noshop", 404, "There's no shop here", `Nobody has a shop at ${ctx.host}.`, `<p>${link("https://looqstore.com/", "Open your own shop")}</p>`) };
  if (r.status === 403 && r.code === "shop_not_open") return { done: simple("closed", 200, "This shop isn't open yet", `The owner is still setting up ${ctx.host}. Please check back a little later.`, `<p>Is this your shop? ${link(ownerLogin(ctx), "Log in")}</p>`) };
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
      // the words on the app's ProductCard: "Sold out", and "From" when the variants are priced differently
      const img = absUrl(p.images?.[0], ctx.origin);
      const soldOut = p.stock === 0 || !list(p.variants).some(available);
      const varies = list(p.variants).some((v) => v.price !== p.price);
      return `<li><a href="${esc(productPath(p.handle))}" style="color:inherit;text-decoration:none">${img ? `<img src="${esc(img)}" alt="${esc(p.title)}" loading="lazy" style="width:100%;aspect-ratio:3/4;object-fit:cover" />` : ""}<span style="display:block">${p.brand ? `${esc(p.brand)} · ` : ""}${esc(p.title)}</span><span style="display:block;font-weight:600">${varies ? "From " : ""}${esc(formatMoney(p.price, p.currency))}${soldOut ? " · Sold out" : ""}</span></a></li>`;
    })
    .join("")}</ul>`;
}

// the labels of the app's Footer
const footerNav = (extra = []) =>
  linkList([{ href: "/", name: "Home" }, { href: "/shop", name: "All products" }, { href: "/categories", name: "All categories" }, ...extra, { href: "/p/privacy", name: "Privacy" }, { href: "/p/terms", name: "Terms" }], "Shop links");

/* ------------------------------ home: the same choices as home/HomeSections.jsx, Hero.jsx and ProductHero.jsx ------------------------------ */
const SECTION_TYPES = new Set(["hero", "banner", "categories", "products", "mosaic", "usp", "text", "ad"]);
const count = (n) => Number(n).toLocaleString("en-US");

/** The hero part of mergeConfig (store/StoreProvider.jsx): the built-in default banner counts as "nothing written". */
function heroConfig(cfg) {
  const d = DEFAULT_STOREFRONT.hero;
  const own = cfg.hero || {};
  if (own.title && own.title !== d.title) return { ...d, ...own };
  const custom = (k) => (own[k] && own[k] !== d[k] ? own[k] : "");
  return { title: "", subtitle: "", eyebrow: custom("eyebrow"), cta: custom("cta"), imageUrl: custom("imageUrl") };
}

/** What the hero says. `picks`: there is no picture, so the app puts the newest products there instead. */
function heroCopy(section, cfg, name, total) {
  const p = section.props || {};
  const h = heroConfig(cfg);
  let slides = list(p.slides).filter((s) => s && (s.media?.url || s.title));
  if (!slides.length) slides = [{ media: h.imageUrl ? { url: h.imageUrl } : undefined, eyebrow: h.eyebrow, title: h.title || (h.imageUrl ? name : ""), subtitle: h.subtitle, cta: h.cta || (h.imageUrl ? "Shop now" : "") }];
  const slide = slides[0];
  const bare = p.layout === "carousel" && slides.length > 1 ? !slides.some((s) => s.media?.url) : !slide.media?.url;
  const copy = { picks: bare, eyebrow: slide.eyebrow, title: slide.title, subtitle: slide.subtitle, cta: slide.cta, href: safeHref(slide.href) || "/shop" };
  if (!bare) return copy;
  const tagline = cfg.tagline && cfg.tagline !== DEFAULT_STOREFRONT.tagline ? cfg.tagline : "";
  return { ...copy, title: slide.title || `New at ${name}`, subtitle: slide.subtitle || tagline, cta: slide.cta || (total > 1 ? `Shop all ${count(total)} products` : "Shop now") };
}

/** The newest products the hero shows, five as on a desktop: with a photo, the ones in stock first. */
function heroPicks(items) {
  const usable = items.filter((p) => p.images?.[0]);
  const inStock = usable.filter((p) => p.stock !== 0 && list(p.variants).some(available));
  return [...inStock, ...usable.filter((p) => !inStock.includes(p))].slice(0, 5);
}

const sectionLimit = (s) => Math.max(1, Math.min(60, Number(s.props?.limit) || 12));

/** The API query of a products section (home/ProductsSection.jsx), or "" for one we do not mirror (ads, nothing chosen). */
function sectionQuery(props = {}) {
  const value = encodeURIComponent(String(props.value || "").trim());
  switch (props.source) {
    case "featured": return "sort=featured";
    case "category": return value ? `category=${value}` : "";
    case "collection": return value ? `collection=${value}` : "";
    case "ids": return value ? `ids=${value}` : "";
    case "sponsored": return "";
    default: return "sort=newest";
  }
}

function findCategories(tree, handles) {
  const byHandle = new Map();
  const walk = (items) => list(items).forEach((c) => { byHandle.set(c.handle, c); walk(c.children); });
  walk(tree);
  return handles.map((h) => byHandle.get(h)).filter(Boolean);
}

async function home(ctx, shop) {
  const [sf, newest, tree] = await Promise.all([ctx.api("/api/storefront"), ctx.api("/api/products?sort=newest&limit=24"), ctx.api("/api/categories/tree?depth=2")]);
  if (!ok(sf) || !ok(newest)) return FALLBACK;
  const cfg = sf.data;
  const name = cfg.storeName || shop.name;
  const items = list(newest.data.items);
  const total = Number(newest.data.total) || items.length;
  const topCats = list(tree.data?.items);
  const catLinks = (cats) => cats.map((c) => ({ href: categoryPath(c.handle), name: c.name }));

  const configured = list(cfg.home?.sections);
  const sections = (configured.length ? configured : DEFAULT_HOME_SECTIONS.filter((s) => s.type !== "usp")).filter((s) => s && typeof s === "object" && s.enabled !== false && SECTION_TYPES.has(s.type));
  // on an untouched homepage without a picture the hero shows the newest products and the rail below carries on from there
  const carryOn = !configured.length && !heroConfig(cfg).imageUrl;

  // product rails other than "newest" need their own query; three of them are plenty for one page
  const rails = sections.filter((s) => s.type === "products" && sectionQuery(s.props)).slice(0, 3);
  const fetched = await Promise.all(rails.map((s) => (sectionQuery(s.props) === "sort=newest" ? newest : ctx.api(`/api/products?${sectionQuery(s.props)}&limit=${sectionLimit(s)}`))));

  const parts = [`<p><strong>${esc(name)}</strong></p>`];
  let hasH1 = false;
  let hasCategories = false;
  if (newest.headers.get("x-catalog-live") === "false") parts.push(para("Our catalogue is being set up"), para("Products will show up here as soon as they're ready. Please check back shortly."));
  sections.forEach((s, i) => {
    if (s.type === "hero") {
      const hero = heroCopy(s, cfg, name, total);
      const first = i === 0 && !!hero.title;
      parts.push(para(hero.eyebrow), hero.title ? (first ? h1(hero.title) : h2(hero.title)) : "", para(hero.subtitle), hero.cta ? `<p>${link(hero.href, hero.cta)}</p>` : "");
      if (hero.picks) parts.push(productList(ctx, heroPicks(items)));
      hasH1 ||= first;
    } else if (s.type === "categories") {
      const p = s.props || {};
      const limit = Math.max(1, Math.min(40, Number(p.limit) || 12));
      const cats = p.source === "manual" ? findCategories(topCats, list(p.handles).slice(0, limit)) : topCats.slice(0, limit);
      if (cats.length) parts.push(s.title ? h2(s.title) : "", linkList(catLinks(cats), s.title || "Categories"));
      hasCategories ||= cats.length > 0;
    } else if (rails.includes(s)) {
      const res = fetched[rails.indexOf(s)];
      if (!ok(res)) return;
      const skip = carryOn && s.props?.source === "new";
      const shown = skip ? heroPicks(items) : [];
      const rail = list(res.data.items).filter((p) => !shown.some((x) => x.id === p.id)).slice(0, sectionLimit(s));
      const title = skip ? "More new arrivals" : s.title;
      if (rail.length) parts.push(title ? h2(title) : "", productList(ctx, rail));
    }
  });
  // the header shows the shop name and the categories whatever the sections are
  if (!hasH1) parts.splice(1, 0, h1(name));
  if (!hasCategories) parts.push(linkList(catLinks(topCats), "Categories"));

  const tagline = cfg.tagline && cfg.tagline !== DEFAULT_STOREFRONT.tagline ? cfg.tagline : "";
  // the owner's own title and description (config.seo), when the API stores them
  const seo = cfg.seo || {};
  const byProducts = [...topCats].sort((a, b) => (Number(b.productCount) || 0) - (Number(a.productCount) || 0)).map((c) => c.name);
  const title = homeTitle(name, byProducts, seo.homeTitle);
  const description = oneLine(seo.homeDescription, 160) || oneLine(`${name}: ${tagline || `shop online${topCats.length ? ` for ${topCats.slice(0, 4).map((c) => c.name).join(", ")}` : ""}.`}`, 160);
  const image = [heroConfig(cfg).imageUrl, cfg.logoUrl].map((v) => absUrl(v, ctx.origin)).find((u) => u.startsWith("https://")) || firstImage(ctx, items);
  return {
    kind: "ok",
    // a slow or failed side call (categories, a product rail) still gives a page, but not one worth keeping
    partial: !ok(tree) || !fetched.every(ok),
    head: headTags({ title, description, canonical: `${ctx.origin}/`, image, siteName: name }),
    body: page([...parts, footerNav()]),
  };
}

/* ------------------------------ listings ------------------------------ */
/** One page of a product listing: { items, total, pages }, or { done } with a finished answer. */
async function listing(ctx, shop, query, num) {
  const r = await ctx.api(`/api/products?${query}limit=${PAGE_SIZE}${num > 1 ? `&page=${num}` : ""}`);
  if (!ok(r)) return { done: FALLBACK };
  const items = list(r.data.items);
  const total = Number(r.data.total) || items.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // past the last page: a 404 only when this catalogue is readable and ours is the authority
  if (num > pages) return { done: shop.backend === "medusa" || r.headers.get("x-catalog-live") === "false" ? FALLBACK : notFoundPage(shop.name) };
  return { items, total, pages, categories: list(r.data.categories) };
}

const results = (total) => para(`${count(total)} ${total === 1 ? "result" : "results"}`);
const nothingHere = (total) => (total ? "" : para("No products found") + para("Nothing here yet. Browse all products instead."));
const pageTitle = (title, store, num) => [title, num > 1 ? `Page ${num}` : "", store].filter(Boolean).join(" — ");

async function shopAll(ctx, shop, route) {
  const num = pageNumber(ctx.search, route);
  const found = await listing(ctx, shop, "", num);
  if (found.done) return found.done;
  const { items, total, pages } = found;
  const cats = found.categories.map((c) => c.name).slice(0, 4);
  const crumbs = [{ href: "/", name: "Home" }, { path: "/shop", name: "Shop" }];
  const more = num > 1 ? ` Page ${num} of ${pages}.` : "";
  return {
    kind: "ok",
    head: headTags({ title: pageTitle("Shop", shop.name, num), description: oneLine(`All products at ${shop.name}${cats.length ? `: ${cats.join(", ")}` : ""}.${more}`, 160), canonical: `${ctx.origin}/shop${num > 1 ? `?page=${num}` : ""}`, image: firstImage(ctx, items), siteName: shop.name, ld: [breadcrumbLd(crumbs, ctx.origin)] }),
    body: page([h1("All products"), results(total), productList(ctx, items), nothingHere(total), pager("/shop", num, pages), footerNav()]),
  };
}

async function category(ctx, shop, route) {
  const info = await ctx.api(`/api/category?handle=${encodeURIComponent(route.handle)}`);
  if (info.status === 404 && info.code === "category_not_found") return (await reallyMissing(ctx, shop)) ? notFoundPage(shop.name, "Category not found", "It may have been renamed or removed.", ["/shop", "Browse all products"]) : FALLBACK;
  if (!ok(info) || !info.data.category) return FALLBACK;
  const { category: cat, breadcrumb, children } = info.data;
  const num = pageNumber(ctx.search, route);
  const found = await listing(ctx, shop, `category=${encodeURIComponent(cat.handle)}&`, num);
  if (found.done) return found.done;
  const { items, total, pages } = found;
  const path = categoryPath(cat.handle);
  const crumbs = [{ href: "/", name: "Home" }, ...list(breadcrumb).map((b, i, a) => (i < a.length - 1 ? { href: categoryPath(b.handle), name: b.name } : { path: categoryPath(b.handle), name: b.name }))];
  const trail = list(breadcrumb).map((b) => b.name).join(" › ") || cat.name;
  const more = num > 1 ? ` Page ${num} of ${pages}.` : "";
  return {
    kind: "ok",
    head: headTags({ title: pageTitle(cat.name, shop.name, num), description: oneLine(`Shop ${trail} at ${shop.name}. ${total} ${total === 1 ? "product" : "products"}.${more}`, 160), canonical: `${ctx.origin}${path}${num > 1 ? `?page=${num}` : ""}`, image: absUrl(cat.image, ctx.origin) || firstImage(ctx, items), siteName: shop.name, ld: [breadcrumbLd(crumbs, ctx.origin)] }),
    body: page([
      crumbs.length > 2 ? breadcrumbNav(crumbs) : "", // the app shows a trail only below the top level
      h1(cat.name),
      results(total),
      linkList(list(children).map((c) => ({ href: categoryPath(c.handle), name: c.name })), "Subcategories"),
      productList(ctx, items),
      nothingHere(total),
      pager(path, num, pages),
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
    body: page([breadcrumbNav(crumbs), h1("All categories"), nest(tree.data.items) || para("No categories yet") + para("Categories appear here once products are added."), footerNav()]),
  };
}

async function product(ctx, shop, route) {
  const r = await ctx.api(`/api/products/${encodeURIComponent(route.handle)}`);
  if (r.status === 404 && r.code === "product_not_found") return (await reallyMissing(ctx, shop)) ? notFoundPage(shop.name, "Product not found", "It may have been removed or is no longer available.", ["/shop", "Browse the shop"]) : FALLBACK;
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
  // the app's trail also has the brand; it is a filter link, so it stays out of the BreadcrumbList
  const shownCrumbs = p.brand && shop.backend !== "medusa" ? [...crumbs.slice(0, -1), { href: `/shop?brand=${encodeURIComponent(p.brand)}`, name: p.brand }, crumbs.at(-1)] : crumbs;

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
  // as the app: nothing is said about a variant with plenty of stock
  const stockLine = !variant || !available(variant) ? "Out of stock" : variant.stock !== null && variant.stock !== undefined && variant.stock <= 5 ? `Only ${variant.stock} left` : "";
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
      breadcrumbNav(shownCrumbs),
      p.brand ? `<p>${esc(p.brand)}</p>` : "",
      h1(p.title),
      para(formatCopy(p.shortDescription || p.subtitle)),
      variant ? `<p><strong style="font-size:1.5rem">${esc(formatMoney(variant.price, currency))}</strong>${off > 0 ? ` <s>${inr ? "MRP " : ""}${esc(formatMoney(variant.compareAtPrice, currency))}</s> (${off}% OFF)` : ""}</p>` : para("Unavailable"),
      inr ? para("inclusive of all taxes") : "",
      stockLine ? `<p><strong>${esc(stockLine)}</strong></p>` : "",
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
  if (out.kind === "fallback") return { ...out, noindex };
  if (out.kind === "ok" && noindex) return { ...out, noindex: true, head: `${out.head}\n<meta name="robots" content="noindex" />` };
  return out;
}
