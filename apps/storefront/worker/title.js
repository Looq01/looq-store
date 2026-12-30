/**
 * The home page <title>: "<Shop>: <top categories>" within 60 characters, or the owner's own title when they wrote one.
 * No imports on purpose: the app can use the same function, so the tab says what the server-rendered page said.
 */
export const TITLE_MAX = 60;

export function homeTitle(name, categories = [], custom = "") {
  const own = String(custom || "").trim();
  if (own) return own;
  const shop = String(name || "").replace(/\s+/g, " ").trim();
  const picked = [];
  for (const category of categories) {
    const label = String(category || "").trim();
    if (label && `${shop}: ${[...picked, label].join(", ")}`.length <= TITLE_MAX) picked.push(label);
  }
  if (picked.length) return `${shop}: ${picked.join(", ")}`;
  if (shop.length <= TITLE_MAX) return shop;
  const cut = shop.slice(0, TITLE_MAX + 1);
  const space = cut.lastIndexOf(" ");
  return (space > TITLE_MAX / 2 ? cut.slice(0, space) : shop.slice(0, TITLE_MAX)).trim();
}
