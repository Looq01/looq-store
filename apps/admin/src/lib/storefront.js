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
  };
}

export const DENSITIES = [
  { value: "compact", label: "Compact" },
  { value: "comfortable", label: "Comfortable" },
  { value: "spacious", label: "Spacious" },
];

export const SWATCHES = ["#d6001c", "#111111", "#2563eb", "#15803d", "#c2410c", "#7c3aed", "#be185d"];

export const SOCIALS = [
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/yourstore" },
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/yourstore" },
  { key: "x", label: "X (Twitter)", placeholder: "https://x.com/yourstore" },
  { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/@yourstore" },
  { key: "pinterest", label: "Pinterest", placeholder: "https://pinterest.com/yourstore" },
];
