/** Browser chrome branding: favicon + theme-color from the storefront config. Pure DOM helpers, no React. */
import { isHex, readableInk } from "./format";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));

/** First letter/number of the store name (falls back to a bullet). */
export const storeInitial = (name) => {
  const m = String(name || "").match(/[\p{L}\p{N}]/u);
  return m ? m[0].toUpperCase() : "•";
};

/** SVG data-URL: the store's initial on the accent colour. */
export function initialIcon(name, accent) {
  const bg = isHex(accent) ? accent.trim() : "#111111";
  const fg = readableInk(bg);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg}"/><text x="32" y="33" text-anchor="middle" dominant-baseline="central" font-family="Inter,Arial,Helvetica,sans-serif" font-size="38" font-weight="700" fill="${fg}">${esc(storeInitial(name))}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Only embedded images or https URLs may become the favicon (no javascript:, http:, relative guesses). */
export const isIconUrl = (u) => /^data:image\/(png|jpe?g|gif|webp|x-icon|vnd\.microsoft\.icon|svg\+xml)[;,]/i.test(u) || /^https:\/\//i.test(u);

function setLink(rel, href, type) {
  let el = document.head.querySelector(`link[rel="${rel}"][data-ls]`);
  if (!el) {
    document.head.querySelectorAll(`link[rel="${rel}"]`).forEach((n) => n.remove()); // the static fallback from index.html
    el = document.createElement("link");
    el.rel = rel;
    el.setAttribute("data-ls", "1");
    document.head.appendChild(el);
  }
  if (type) el.type = type; else el.removeAttribute("type");
  el.href = href;
}

/** Favicon priority: the owner's faviconUrl, then the logo, then the store initial on the accent colour. */
export function applyBranding({ storeName, logoUrl, faviconUrl, accent }) {
  const fav = String(faviconUrl || "").trim();
  const logo = String(logoUrl || "").trim();
  const icon = fav && isIconUrl(fav) ? fav : logo && isIconUrl(logo) ? logo : "";
  if (icon) setLink("icon", icon, /^data:image\/svg/i.test(icon) || /\.svg(\?|$)/i.test(icon) ? "image/svg+xml" : undefined);
  else setLink("icon", initialIcon(storeName, accent), "image/svg+xml");
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) { meta = document.createElement("meta"); meta.name = "theme-color"; document.head.appendChild(meta); }
  meta.setAttribute("content", isHex(accent) ? accent.trim() : "#ffffff");
}
