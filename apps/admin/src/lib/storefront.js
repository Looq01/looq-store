import { DEFAULT_STOREFRONT } from "@looq-store/shared";

/** Fill any missing nested keys so the forms never read undefined. */
export function mergeConfig(cfg) {
  const d = DEFAULT_STOREFRONT;
  const c = cfg || {};
  return {
    ...d,
    ...c,
    hero: { ...d.hero, ...(c.hero || {}) },
    layout: { ...d.layout, ...(c.layout || {}), density: DENSITIES.some((o) => o.value === c.layout?.density) ? c.layout.density : d.layout.density },
    footer: {
      ...d.footer,
      ...(c.footer || {}),
      columns: (c.footer?.columns || d.footer.columns).map((col) => ({ title: col.title || "", links: (col.links || []).map((l) => ({ label: l.label || "", href: l.href || "" })) })),
      legalLinks: (c.footer?.legalLinks || d.footer.legalLinks).map((l) => ({ label: l.label || "", href: l.href || "" })),
    },
    home: { sections: Array.isArray(c.home?.sections) ? c.home.sections : [] },
    contact: { ...d.contact, ...(c.contact || {}) },
    social: { ...d.social, ...(c.social || {}) },
    theme: { ...d.theme, ...(c.theme || {}) },
    faviconUrl: c.faviconUrl || "",
    pages: c.pages && typeof c.pages === "object" ? c.pages : {},
    whiteLabel: !!c.whiteLabel,
    orderModes: mergeOrderModes(c.orderModes),
  };
}

export function mergeOrderModes(om) {
  const d = DEFAULT_STOREFRONT.orderModes;
  const c = om || {};
  const chat = c.chat || {};
  return {
    hosted: { ...d.hosted, ...(c.hosted || {}) },
    chat: {
      ...d.chat,
      ...chat,
      whatsapp: { ...d.chat.whatsapp, ...(chat.whatsapp || {}) },
      telegram: { ...d.chat.telegram, ...(chat.telegram || {}) },
      collect: { ...d.chat.collect, ...(chat.collect || {}) },
    },
    ownPayment: { ...d.ownPayment, ...(c.ownPayment || {}) },
  };
}

export const DENSITIES = [
  { value: "compact", label: "Compact" },
  { value: "comfortable", label: "Comfortable" },
  { value: "spacious", label: "Spacious" },
];

export const SWATCHES = ["#d6001c", "#111111", "#2563eb", "#15803d", "#c2410c", "#7c3aed", "#be185d"];

/** Curated accent palette for the Branding page (every entry passes 4.5:1 with white text). */
export const ACCENT_PALETTE = [
  { value: "#d6001c", label: "Looq red" },
  { value: "#111111", label: "Ink" },
  { value: "#1d4ed8", label: "Royal blue" },
  { value: "#0f766e", label: "Teal" },
  { value: "#15803d", label: "Forest green" },
  { value: "#b45309", label: "Amber brown" },
  { value: "#c2410c", label: "Burnt orange" },
  { value: "#7c3aed", label: "Violet" },
  { value: "#be185d", label: "Berry" },
  { value: "#334155", label: "Slate" },
];
export const MIN_ACCENT_CONTRAST = 4.5;

export const THEME_BACKGROUNDS = [
  { value: "white", label: "White", swatch: "#ffffff" },
  { value: "warm", label: "Warm", swatch: "#faf6f0" },
  { value: "cool", label: "Cool", swatch: "#f2f6fa" },
];
export const FONT_PAIRS = [
  { value: "inter", label: "Inter", sample: "Clean and modern", family: "Inter, system-ui, sans-serif" },
  { value: "serif-sans", label: "Serif + sans", sample: "Classic and editorial", family: "Georgia, 'Times New Roman', serif" },
  { value: "rounded", label: "Rounded", sample: "Friendly and soft", family: "'Nunito', 'Trebuchet MS', system-ui, sans-serif" },
];

export const SOCIALS = [
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/yourstore" },
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/yourstore" },
  { key: "x", label: "X (Twitter)", placeholder: "https://x.com/yourstore" },
  { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/@yourstore" },
  { key: "pinterest", label: "Pinterest", placeholder: "https://pinterest.com/yourstore" },
];
