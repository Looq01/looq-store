// Per-page <head> tags and JSON-LD. `routeHead(route)` is the single source: the build writes it into each static HTML file,
// and the client calls `applyHead(routeHead(route))` so the dev server and any client-side change stay in step.
import { FAQ } from "./faqData";
import { GITHUB_SERVER_URL, GITHUB_URL, SUPPORT_EMAIL } from "./lib";
import { DEFINITION, HOME_DESCRIPTION, LICENSE_URL, ORIGIN, PRICE_HOSTED_INR, SITE_NAME, SUMMARY, TAGLINE } from "./siteData";
import { readingMinutes, wordCount, inlineText } from "./blog/text.js";
import { POSTS } from "./blog/lib.js";
import { PAGE_FAQ } from "./pages/content.js";

export const OG_IMAGE = `${ORIGIN}/og.png`;
export const OG_ALT = `${SITE_NAME}: ${TAGLINE}`;
const ID = { org: `${ORIGIN}/#organization`, site: `${ORIGIN}/#website`, app: `${ORIGIN}/#software`, front: `${ORIGIN}/#source-storefront`, server: `${ORIGIN}/#source-server` };

const abs = (p) => (/^https?:\/\//.test(p) ? p : `${ORIGIN}${p.startsWith("/") ? "" : "/"}${p}`);
const urlOf = (path) => (path === "/" ? `${ORIGIN}/` : `${ORIGIN}${path}`);

const organization = () => ({
  "@type": "Organization",
  "@id": ID.org,
  name: SITE_NAME,
  url: `${ORIGIN}/`,
  logo: { "@type": "ImageObject", url: `${ORIGIN}/icon-512.png`, width: 512, height: 512 },
  description: SUMMARY,
  email: SUPPORT_EMAIL,
  contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: SUPPORT_EMAIL, availableLanguage: ["English"] },
  sameAs: [GITHUB_URL, GITHUB_SERVER_URL],
});
const publisher = () => ({ "@type": "Organization", "@id": ID.org, name: SITE_NAME, url: `${ORIGIN}/`, logo: { "@type": "ImageObject", url: `${ORIGIN}/icon-512.png` } });

const website = () => ({ "@type": "WebSite", "@id": ID.site, url: `${ORIGIN}/`, name: SITE_NAME, description: HOME_DESCRIPTION, inLanguage: "en-IN", publisher: { "@id": ID.org } });

const software = () => ({
  "@type": "SoftwareApplication",
  "@id": ID.app,
  name: SITE_NAME,
  url: `${ORIGIN}/`,
  description: DEFINITION,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  image: OG_IMAGE,
  inLanguage: "en-IN",
  license: LICENSE_URL,
  featureList: [
    "Product catalogue from a Google Sheet, Excel file, CSV or Medusa store, or products added in the admin",
    "A storefront at yourshop.looqstore.com with HTTPS",
    "Orders sent to the seller's WhatsApp or Telegram",
    "Seller's own UPI QR or payment gateway (Stripe, Razorpay); no commission on orders",
    "AI shopping assistant that only shows real products from the catalogue",
    "Open source under AGPL-3.0, self-hostable on your own domain",
  ],
  author: { "@id": ID.org },
  publisher: { "@id": ID.org },
  offers: [
    {
      "@type": "Offer",
      name: "Hosted",
      description: "Hosted on yourname.looqstore.com with HTTPS, unlimited products and 1,000 AI replies a month. No tax added. Cancel any time.",
      price: String(PRICE_HOSTED_INR),
      priceCurrency: "INR",
      priceSpecification: { "@type": "UnitPriceSpecification", price: String(PRICE_HOSTED_INR), priceCurrency: "INR", billingDuration: "P1M", unitText: "month", valueAddedTaxIncluded: false },
      availability: "https://schema.org/InStock",
      url: `${ORIGIN}/pricing`,
    },
    {
      "@type": "Offer",
      name: "Self-host",
      description: "Free and open source (AGPL-3.0). You deploy it yourself, on your own domain.",
      price: "0",
      priceCurrency: "INR",
      availability: "https://schema.org/InStock",
      url: GITHUB_URL,
    },
  ],
});

const sourceCode = (id, name, repo, desc) => ({
  "@type": "SoftwareSourceCode",
  "@id": id,
  name,
  description: desc,
  codeRepository: repo,
  license: LICENSE_URL,
  programmingLanguage: ["JavaScript", "TypeScript"],
  targetProduct: { "@id": ID.app },
  author: { "@id": ID.org },
});

const faqPage = (items) => ({
  "@type": "FAQPage",
  mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});

const crumbs = (trail) => ({
  "@type": "BreadcrumbList",
  itemListElement: trail.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: urlOf(path) })),
});

const authorNode = (a) => (!a || a.name === SITE_NAME ? { "@id": ID.org, "@type": "Organization", name: SITE_NAME, url: `${ORIGIN}/` } : { "@type": "Person", name: a.name, ...(a.url ? { url: a.url } : {}) });
const postImage = (p) => (p.cover?.src ? abs(p.cover.src) : OG_IMAGE);

const postNode = (p, full) => ({
  "@type": "BlogPosting",
  "@id": `${urlOf(`/blog/${p.slug}`)}#article`,
  mainEntityOfPage: { "@type": "WebPage", "@id": urlOf(`/blog/${p.slug}`) },
  url: urlOf(`/blog/${p.slug}`),
  headline: p.title,
  description: p.description,
  datePublished: p.date,
  dateModified: p.updated || p.date,
  author: authorNode(p.author),
  publisher: publisher(),
  image: postImage(p),
  inLanguage: "en-IN",
  ...(full ? {
    keywords: (p.tags || []).join(", "),
    wordCount: wordCount(p),
    timeRequired: `PT${readingMinutes(p)}M`,
    ...(p.sources?.length ? { citation: p.sources.map((s) => ({ "@type": "CreativeWork", name: s.label, url: s.url })) } : {}),
  } : {}),
});

const lastModified = () => (POSTS.length ? POSTS.map((p) => p.updated || p.date).sort().pop() : undefined);

/** The head of one route: { title, description, path, type, image, noindex, jsonLd, article }. */
export function routeHead(route) {
  const base = { image: OG_IMAGE, imageAlt: OG_ALT, type: "website", path: route.path, themeColor: "#ffffff", jsonLd: [] };
  switch (route.name) {
    case "home":
      return {
        ...base,
        title: `Turn a Google Sheet into an online store | ${SITE_NAME}`,
        description: HOME_DESCRIPTION,
        jsonLd: [organization(), website(), software(), sourceCode(ID.front, "looq-store", GITHUB_URL, "Storefront and admin of looq store."), sourceCode(ID.server, "looq-store-server", GITHUB_SERVER_URL, "Platform server of looq store."), faqPage(FAQ.map((f) => [f.q, f.a]))],
      };
    case "legal": {
      const privacy = route.page === "privacy";
      const name = privacy ? "Privacy policy" : "Terms of service";
      return {
        ...base,
        title: `${name} · ${SITE_NAME}`,
        description: privacy
          ? "How looq store handles your data: what we collect, how Google sign-in and Google Sheets data are used, who we share it with, how long we keep it and how to delete it."
          : "The terms for using looq store: your shop and content, orders and payments, the AI assistant, price, availability and ending the service. Written in plain words.",
        jsonLd: [{ "@type": "WebPage", name, url: urlOf(route.path), isPartOf: { "@id": ID.site } }, crumbs([["Home", "/"], [name, route.path]])],
      };
    }
    case "signup":
      return {
        ...base,
        title: `Start your online store | ${SITE_NAME}`,
        description: "Create your looq store shop: choose a store name and address, then add your products from a Google Sheet, Excel, CSV, Medusa or by hand. Hosted plan ₹199/month with no tax added, or self-host for free.",
        jsonLd: [{ "@type": "WebPage", name: "Create your shop", url: urlOf(route.path), isPartOf: { "@id": ID.site } }, crumbs([["Home", "/"], ["Create your shop", route.path]])],
      };
    case "checkout":
      return { ...base, title: `Open your shop · ${SITE_NAME}`, description: "Pay for your first month and your looq store shop goes live.", noindex: true };
    case "blog":
      return {
        ...base,
        title: `Selling Online in India: Guides for Small Sellers`,
        description: "Plain guides and data for small sellers in India: selling online from a spreadsheet, what the tools cost, WhatsApp orders and AI shopping assistants.",
        jsonLd: [
          {
            "@type": "Blog",
            "@id": `${ORIGIN}/blog#blog`,
            url: urlOf("/blog"),
            name: `${SITE_NAME} blog`,
            description: "Guides and data for small sellers in India selling online.",
            inLanguage: "en-IN",
            publisher: publisher(),
            ...(lastModified() ? { dateModified: lastModified() } : {}),
            blogPost: POSTS.map((p) => postNode(p, false)),
          },
          crumbs([["Home", "/"], ["Blog", "/blog"]]),
        ],
      };
    case "post": {
      const p = route.post;
      return {
        ...base,
        title: p.seoTitle || `${inlineText(p.title)} · ${SITE_NAME}`, // seoTitle is used as written: no site name appended
        description: p.description,
        type: "article",
        image: postImage(p),
        imageAlt: p.cover?.alt || OG_ALT,
        imageSized: !!p.cover?.src, // covers are 1200x630, like the site card
        article: { published: p.date, modified: p.updated || p.date, author: p.author?.name, tags: p.tags || [] },
        jsonLd: [postNode(p, true), crumbs([["Home", "/"], ["Blog", "/blog"], [inlineText(p.title), route.path]]), ...(p.body || []).filter((b) => b[0] === "faq").map((b) => faqPage(b[1]))],
      };
    }
    case "page": {
      const { id, name, title, description } = route.page;
      const type = id === "about" ? "AboutPage" : id === "contact" ? "ContactPage" : "WebPage";
      return {
        ...base,
        title,
        description,
        jsonLd: [
          { "@type": type, name, description, url: urlOf(route.path), isPartOf: { "@id": ID.site }, about: { "@id": ID.org } },
          organization(),
          crumbs([["Home", "/"], [name, route.path]]),
          ...(id === "pricing" ? [software()] : []),
          ...(PAGE_FAQ[id] ? [faqPage(PAGE_FAQ[id])] : []),
        ],
      };
    }
    default:
      return { ...base, title: `Page not found · ${SITE_NAME}`, description: "This page doesn't exist. Go back to the looq store home page.", noindex: true, path: "/" };
  }
}

/** The head as a flat list of tags. Both the static HTML and the client updater are made from this. */
export function headTags(h) {
  const url = urlOf(h.path);
  const t = [
    { tag: "meta", key: "name=description", attrs: { name: "description", content: h.description } },
    { tag: "meta", key: "name=robots", attrs: { name: "robots", content: h.noindex ? "noindex, follow" : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" } },
    { tag: "link", key: "rel=canonical", attrs: { rel: "canonical", href: url } },
    { tag: "meta", key: "name=theme-color", attrs: { name: "theme-color", content: h.themeColor } },
    { tag: "meta", key: "property=og:type", attrs: { property: "og:type", content: h.type } },
    { tag: "meta", key: "property=og:site_name", attrs: { property: "og:site_name", content: SITE_NAME } },
    { tag: "meta", key: "property=og:locale", attrs: { property: "og:locale", content: "en_IN" } },
    { tag: "meta", key: "property=og:title", attrs: { property: "og:title", content: h.title } },
    { tag: "meta", key: "property=og:description", attrs: { property: "og:description", content: h.description } },
    { tag: "meta", key: "property=og:url", attrs: { property: "og:url", content: url } },
    { tag: "meta", key: "property=og:image", attrs: { property: "og:image", content: h.image } },
    { tag: "meta", key: "property=og:image:alt", attrs: { property: "og:image:alt", content: h.imageAlt } },
    ...(h.image === OG_IMAGE || h.imageSized ? [
      { tag: "meta", key: "property=og:image:width", attrs: { property: "og:image:width", content: "1200" } },
      { tag: "meta", key: "property=og:image:height", attrs: { property: "og:image:height", content: "630" } },
    ] : []),
    { tag: "meta", key: "name=twitter:card", attrs: { name: "twitter:card", content: "summary_large_image" } },
    { tag: "meta", key: "name=twitter:title", attrs: { name: "twitter:title", content: h.title } },
    { tag: "meta", key: "name=twitter:description", attrs: { name: "twitter:description", content: h.description } },
    { tag: "meta", key: "name=twitter:image", attrs: { name: "twitter:image", content: h.image } },
    { tag: "meta", key: "name=twitter:image:alt", attrs: { name: "twitter:image:alt", content: h.imageAlt } },
  ];
  if (h.article) {
    t.push({ tag: "meta", key: "property=article:published_time", attrs: { property: "article:published_time", content: h.article.published } });
    t.push({ tag: "meta", key: "property=article:modified_time", attrs: { property: "article:modified_time", content: h.article.modified } });
    if (h.article.author) t.push({ tag: "meta", key: "property=article:author", attrs: { property: "article:author", content: h.article.author } });
    h.article.tags.forEach((g, i) => t.push({ tag: "meta", key: `property=article:tag#${i}`, attrs: { property: "article:tag", content: g } }));
  }
  if (h.jsonLd.length) t.push({ tag: "script", key: "ld", attrs: { type: "application/ld+json" }, text: JSON.stringify({ "@context": "https://schema.org", "@graph": h.jsonLd }) });
  return t;
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Head markup for the static HTML (between the build's head markers). */
export function headHtml(h) {
  const tags = headTags(h).map((x) => {
    const attrs = Object.entries(x.attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join("");
    return x.tag === "script" ? `<script${attrs}>${x.text.replace(/</g, "\\u003c")}</script>` : `<${x.tag}${attrs}>`;
  });
  return [`<title>${esc(h.title)}</title>`, ...tags].map((l) => `    ${l}`).join("\n");
}

/** Client side: make document.head match `h` (replaces what the static HTML or the previous page put there). */
export function applyHead(h) {
  const canon = document.querySelector('link[rel="canonical"]');
  if (document.title === h.title && canon && canon.getAttribute("href") === urlOf(h.path) && document.querySelector('script[type="application/ld+json"]')) return; // the static HTML already has it
  document.title = h.title;
  const head = document.head;
  head.querySelectorAll('meta[name="description"],meta[name="robots"],meta[name="theme-color"],meta[property^="og:"],meta[property^="article:"],meta[name^="twitter:"],link[rel="canonical"],script[type="application/ld+json"]').forEach((n) => n.remove());
  for (const x of headTags(h)) {
    const el = document.createElement(x.tag);
    for (const [k, v] of Object.entries(x.attrs)) el.setAttribute(k, v);
    if (x.text) el.textContent = x.text;
    head.appendChild(el);
  }
}
