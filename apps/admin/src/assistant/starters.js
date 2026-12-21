const has = (p, s) => p === s || p.startsWith(`${s}/`);

export const PAGE_LABELS = [
  ["/source/mapping", "Map columns"], ["/source", "Source"], ["/products", "Products"], ["/orders", "Orders"], ["/homepage", "Homepage"],
  ["/storefront", "Storefront"], ["/ads", "Ads"], ["/import", "Import"], ["/settings/auth", "Sign-in settings"], ["/settings/users", "Users"],
  ["/settings/store", "Store settings"], ["/", "Dashboard"],
];
export const pageLabel = (pathname) => (PAGE_LABELS.find(([p]) => (p === "/" ? pathname === "/" : has(pathname, p))) || [0, "Admin"])[1];

/** Starter prompts for the open page. `text: true` = wording help, so the tone picker is relevant. */
export function startersFor(pathname, entityType) {
  if (entityType === "mapping" || has(pathname, "/source/mapping")) return [
    { label: "Map my columns", prompt: "Map my sheet columns to the store fields." },
    { label: "What's still missing?", prompt: "Which required fields still need a column, and which sheet column would fit?" },
    { label: "Keep or ignore the extras", prompt: "Which of my unused columns are worth keeping as custom attributes?" },
  ];
  if (entityType === "product" || has(pathname, "/products")) return [
    { label: "Write a better description", prompt: "Write a better description for this product.", text: true },
    { label: "Suggest SEO title & description", prompt: "Suggest an SEO title and meta description for this product.", text: true },
    { label: "Improve the title", prompt: "Make the product title clearer and more searchable.", text: true },
  ];
  if (entityType === "homepage" || has(pathname, "/homepage")) return [
    { label: "Make the hero more premium", prompt: "Make the hero section feel more premium.", text: true },
    { label: "Add a sale banner", prompt: "Add a banner section for a weekend sale.", text: true },
    { label: "Suggest a better section order", prompt: "Suggest a better order and mix of sections for my homepage." },
  ];
  if (entityType === "ads" || has(pathname, "/ads")) return [
    { label: "Suggest placements", prompt: "Suggest which ad placements to turn on for a new store, and why." },
    { label: "Create a house ad", prompt: "Create a direct ad for a weekend sale.", text: true },
  ];
  if (entityType === "storefront" || has(pathname, "/storefront")) return [
    { label: "Suggest a colour palette", prompt: "Suggest an accent colour for my storefront.", text: true },
    { label: "Write a friendlier tagline", prompt: "Write a friendlier tagline and hero copy.", text: true },
  ];
  return [
    { label: "What can you help with here?", prompt: "What can you help me with on this page?" },
    { label: "Get my catalogue live", prompt: "What do I still need to do to get my catalogue live?" },
  ];
}
export const usesTone = (pathname, entityType) => startersFor(pathname, entityType).some((s) => s.text);
