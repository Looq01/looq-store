/**
 * Mirrors the route table in src/App.jsx. A new route added there MUST be added here, or it answers 404.
 * The titles are each page's usePageTitle() text, so the tab says the same before and after React loads.
 */
const PRIVATE = { cart: "Your cart", checkout: "Checkout", o: "Order summary", track: "Track your order", account: "My account", wishlist: "Wishlist", login: "Log in", signup: "Create account", verify: "Verify email", forgot: "Forgot password", reset: "Reset password", search: "Search" };

/** Paths that belong to the API Worker (its routes win in production): never touched here. */
export const isApiPath = (p) => /^\/(api|store|webhooks|mcp)(\/|$)/.test(p) || p === "/img" || p === "/ads.txt";

const decode = (s) => { try { return decodeURIComponent(s); } catch { return null; } };

/** pathname -> { name, ... } or null for a path the app does not have. Matching is case-insensitive like react-router's. */
export function matchRoute(pathname) {
  const segs = pathname.split("/").filter(Boolean).map(decode);
  if (segs.includes(null)) return null;
  if (!segs.length) return { name: "home" };
  const head = segs[0].toLowerCase();
  const rest = segs.slice(1);
  if (head === "shop" && !rest.length) return { name: "shop" };
  if (head === "categories" && !rest.length) return { name: "categories" };
  if (head === "c") return rest.length ? { name: "category", handle: rest.join("/") } : { name: "shop" };
  if (head === "product" && rest.length === 1) return { name: "product", handle: rest[0] };
  if (head === "p" && rest.length === 1) return { name: "static", key: rest[0] };
  if (Object.prototype.hasOwnProperty.call(PRIVATE, head) && !rest.length) return { name: "private", title: PRIVATE[head] };
  if (head === "order" && rest.length === 1) return { name: "private", title: "Order status" };
  if (head === "order" && rest.length === 2 && rest[1].toLowerCase() === "confirmed") return { name: "private", title: "Order confirmed" };
  if (head === "auth" && rest.length === 1 && rest[0].toLowerCase() === "callback") return { name: "private", title: "Signing you in" };
  return null;
}

/** Paths that carry X-Robots-Tag: noindex whatever else happens (they stay crawlable: robots.txt does not block them). */
export const isNoindexPath = (p) => /^\/(cart|checkout|o|order|track|account|wishlist|login|signup|verify|forgot|reset|auth|search)(\/|$)/i.test(p);
