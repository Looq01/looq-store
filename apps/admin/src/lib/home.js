import { AD_PLACEMENT_LABELS, DEFAULT_HOME_SECTIONS } from "@looq-store/shared";
import { clone, isCssColor, isLinkHref, isMediaUrl, uid } from "./util";

export const MAX_SECTIONS = 30;
export const MAX_SLIDES = 8;
export const MAX_CELLS = 12;
export const MAX_USP = 6;

export const SECTION_TYPES = [
  { type: "hero", label: "Hero", desc: "Big headline with an image or video; single, split or carousel." },
  { type: "banner", label: "Banner", desc: "One full-width promo image or video with a link." },
  { type: "categories", label: "Categories", desc: "Round, tile or chip links into your category tree." },
  { type: "products", label: "Products", desc: "A rail or grid: new, featured, a category, a collection, sponsored or hand-picked." },
  { type: "mosaic", label: "Mosaic", desc: "A grid of image tiles with titles and links." },
  { type: "usp", label: "Highlights", desc: "Short reassurance points: delivery, returns, security…" },
  { type: "text", label: "Text", desc: "A paragraph of copy, left or centred." },
  { type: "ad", label: "Ad slot", desc: "Shows an ad placement configured on the Ads page." },
];
export const typeLabel = (t) => SECTION_TYPES.find((x) => x.type === t)?.label || t;

export const USP_ICONS = [
  { value: "truck", label: "Delivery truck" },
  { value: "return", label: "Returns" },
  { value: "shield", label: "Shield / secure" },
  { value: "tag", label: "Price tag" },
  { value: "headset", label: "Support headset" },
  { value: "gift", label: "Gift" },
];

export const PRODUCT_SOURCES = [
  { value: "new", label: "New arrivals" },
  { value: "featured", label: "Featured" },
  { value: "category", label: "A category" },
  { value: "collection", label: "A collection" },
  { value: "sponsored", label: "Sponsored products" },
  { value: "ids", label: "Products I pick" },
];

export const PLACEMENT_OPTIONS = Object.entries(AD_PLACEMENT_LABELS).map(([value, label]) => ({ value, label }));

export const blankMedia = () => ({ kind: "image", url: "" });
export const blankSlide = () => ({ media: blankMedia(), eyebrow: "", title: "", subtitle: "", cta: "", href: "" });

const DEFAULT_PROPS = {
  hero: () => ({ layout: "single", height: "md", overlay: 25, align: "left", autoplayMs: 5000, slides: [blankSlide()] }),
  banner: () => ({ media: blankMedia(), href: "", height: "md", cta: "" }),
  categories: () => ({ variant: "round", source: "top", handles: [], limit: 12 }),
  products: () => ({ source: "new", value: "", limit: 12, layout: "rail", viewAllHref: "" }),
  mosaic: () => ({ columns: 3, cells: [{ media: blankMedia(), title: "", href: "", span: 1 }, { media: blankMedia(), title: "", href: "", span: 1 }, { media: blankMedia(), title: "", href: "", span: 1 }] }),
  usp: () => ({ items: [{ icon: "truck", title: "Fast delivery", text: "Quick shipping across the country" }, { icon: "shield", title: "Secure checkout", text: "Your details stay private" }, { icon: "return", title: "Easy returns", text: "7-day hassle-free returns" }] }),
  text: () => ({ body: "", align: "left" }),
  ad: () => ({ placement: "home.betweenRails" }),
};

export const newSection = (type) => ({
  id: uid(type),
  type,
  enabled: true,
  title: ["categories", "products", "mosaic", "text"].includes(type) ? "" : undefined,
  style: { bg: "", fg: "", padY: "md", width: "contained", radius: "tile" },
  props: DEFAULT_PROPS[type](),
});

export const defaultSections = () => clone(DEFAULT_HOME_SECTIONS);

/** Make sure every section has the objects the editors read, and unique ids. */
export function normalizeSections(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter((s) => s && typeof s === "object" && s.type).map((s) => {
    let id = s.id || uid(s.type);
    while (seen.has(id)) id = uid(s.type);
    seen.add(id);
    const base = DEFAULT_PROPS[s.type] ? DEFAULT_PROPS[s.type]() : {};
    const props = { ...base, ...(s.props || {}) };
    if (s.type === "hero") props.slides = (props.slides || []).map((x) => ({ ...blankSlide(), ...x, media: { ...blankMedia(), ...(x.media || {}) } }));
    if (s.type === "banner") props.media = { ...blankMedia(), ...(props.media || {}) };
    if (s.type === "mosaic") props.cells = (props.cells || []).map((c) => ({ title: "", href: "", span: 1, ...c, media: { ...blankMedia(), ...(c.media || {}) } }));
    if (s.type === "usp") props.items = (props.items || []).map((i) => ({ icon: "truck", title: "", text: "", ...i }));
    if (s.type === "categories") props.handles = Array.isArray(props.handles) ? props.handles : [];
    return { ...s, id, enabled: s.enabled !== false, style: { ...(s.style || {}) }, props };
  });
}

/** Clean copy for saving: drop empty strings / blank rows so the server stores compact JSON. */
export function cleanSections(list) {
  const media = (m) => {
    const out = { kind: m?.kind === "video" ? "video" : "image", url: (m?.url || "").trim() };
    if (out.kind === "video" && m?.poster?.trim()) out.poster = m.poster.trim();
    if (m?.alt?.trim()) out.alt = m.alt.trim();
    return out;
  };
  const strip = (o) => { Object.keys(o).forEach((k) => (o[k] === "" || o[k] === undefined) && delete o[k]); return o; };
  return list.map((s) => {
    const p = clone(s.props || {});
    if (s.type === "hero") p.slides = (p.slides || []).filter((x) => x.media?.url?.trim() || x.title?.trim()).map((x) => strip({ ...x, media: media(x.media) }));
    if (s.type === "banner") { p.media = media(p.media); strip(p); }
    if (s.type === "mosaic") p.cells = (p.cells || []).filter((c) => c.media?.url?.trim()).map((c) => strip({ ...c, media: media(c.media) }));
    if (s.type === "usp") p.items = (p.items || []).filter((i) => i.title?.trim());
    if (s.type === "categories" && p.source !== "manual") delete p.handles;
    if (s.type === "products") { if (!["category", "collection", "ids"].includes(p.source)) delete p.value; strip(p); }
    const style = strip({ ...(s.style || {}) });
    const out = { id: s.id, type: s.type, enabled: !!s.enabled, props: p };
    if (s.title?.trim()) out.title = s.title.trim();
    if (s.subtitle?.trim()) out.subtitle = s.subtitle.trim();
    if (Object.keys(style).length) out.style = style;
    return out;
  });
}

const checkMedia = (m, label, errs, { required = false } = {}) => {
  const url = (m?.url || "").trim();
  if (!url) { if (required) errs.push(`${label}: add an image or video URL`); return; }
  if (!isMediaUrl(url)) errs.push(`${label}: the URL must start with http(s):// (or be an uploaded image)`);
  if (m?.poster?.trim() && !isMediaUrl(m.poster)) errs.push(`${label}: poster must be an http(s) URL`);
};
const checkHref = (h, label, errs) => { if (!isLinkHref(h)) errs.push(`${label}: use a path like /c/shoes or a full http(s) address`); };

/** -> string[] of human messages for one section. */
export function validateSection(s) {
  const e = [];
  const st = s.style || {};
  if (!isCssColor(st.bg)) e.push("Background colour must be a hex (#rrggbb) or rgb() value");
  if (!isCssColor(st.fg)) e.push("Text colour must be a hex (#rrggbb) or rgb() value");
  const p = s.props || {};
  if (s.type === "hero") {
    (p.slides || []).forEach((x, i) => { checkMedia(x.media, `Slide ${i + 1}`, e); checkHref(x.href, `Slide ${i + 1} link`, e); });
    if (p.layout === "carousel" && p.autoplayMs && (p.autoplayMs < 2000 || p.autoplayMs > 30000)) e.push("Autoplay must be between 2000 and 30000 ms (or 0 to turn it off)");
  }
  if (s.type === "banner") { checkMedia(p.media, "Banner", e, { required: true }); checkHref(p.href, "Banner link", e); }
  if (s.type === "categories" && p.source === "manual" && !(p.handles || []).length) e.push("Add at least one category handle (or switch to Top categories)");
  if (s.type === "products") {
    if (["category", "collection", "ids"].includes(p.source) && !(p.value || "").trim()) e.push("Fill in the category / collection / ids this section should show");
    checkHref(p.viewAllHref, "“View all” link", e);
  }
  if (s.type === "mosaic") {
    if (!(p.cells || []).some((c) => c.media?.url?.trim())) e.push("Add at least one tile with an image");
    (p.cells || []).forEach((c, i) => { checkMedia(c.media, `Tile ${i + 1}`, e); checkHref(c.href, `Tile ${i + 1} link`, e); });
  }
  if (s.type === "usp" && !(p.items || []).some((i) => i.title?.trim())) e.push("Add at least one highlight with a title");
  if (s.type === "text" && !(p.body || "").trim()) e.push("Write some text");
  if (s.type === "ad" && !AD_PLACEMENT_LABELS[p.placement]) e.push("Choose an ad placement");
  return e;
}

export function validateAll(sections) {
  const out = {};
  sections.forEach((s) => { const m = validateSection(s); if (m.length) out[s.id] = m; });
  return out;
}

export function sectionSummary(s) {
  const p = s.props || {};
  switch (s.type) {
    case "hero": return `${p.layout || "single"} · ${(p.slides || []).filter((x) => x.media?.url || x.title).length} slide(s)`;
    case "banner": return p.media?.url ? (p.media.kind === "video" ? "Video banner" : "Image banner") : "No media yet";
    case "categories": return `${p.variant || "round"} · ${p.source === "manual" ? `${(p.handles || []).length} picked` : "top categories"}`;
    case "products": return `${PRODUCT_SOURCES.find((x) => x.value === p.source)?.label || p.source} · ${p.layout || "rail"}${p.value ? ` · ${p.value}` : ""}`;
    case "mosaic": return `${p.columns || 3} columns · ${(p.cells || []).length} tile(s)`;
    case "usp": return `${(p.items || []).length} highlight(s)`;
    case "text": return (p.body || "").slice(0, 48) || "Empty";
    case "ad": return AD_PLACEMENT_LABELS[p.placement] || "No placement";
    default: return "";
  }
}
