/**
 * Image URL helper. Pure functions, no network.
 * Known CDNs are rewritten in place (no extra round trip); other https URLs go through the API's /img helper
 * (docs/api.md "Images"). data:, blob: and relative URLs are never touched.
 */
import { API_BASE } from "./api";

export const IMG_WIDTHS = [160, 240, 320, 480, 640, 800, 1080, 1440, 1920];

/** A photo the seller uploaded, served by our API: already edge-cached and not resizable, so never sent through /img. */
export const isUploadedImage = (u) => typeof u === "string" && /^(https?:\/\/[^/?#]+)?\/api\/img\/[\w-]+$/.test(u);

const clampW = (w) => Math.max(16, Math.min(3000, Math.round(Number(w) || 0)));
const isHttp = (u) => /^https?:\/\//i.test(u);

/** Rewrite a known CDN URL for width `w` / quality `q`. Returns null for unknown hosts. */
function rewriteCdn(src, w, q, fmt) {
  let url;
  try { url = new URL(src); } catch { return null; }
  const host = url.hostname.toLowerCase();

  if (host === "images.unsplash.com") {
    url.searchParams.set("w", String(w));
    url.searchParams.set("q", String(q));
    if (fmt && fmt !== "auto") url.searchParams.set("fm", fmt);
    else url.searchParams.set("auto", "format");
    if (!url.searchParams.has("fit")) url.searchParams.set("fit", "max");
    url.searchParams.delete("h");
    url.searchParams.delete("crop");
    return url.toString();
  }

  if (host === "res.cloudinary.com" && /\/image\/upload\//.test(url.pathname)) {
    const f = fmt && fmt !== "auto" ? `f_${fmt}` : "f_auto";
    url.pathname = url.pathname.replace("/image/upload/", `/image/upload/w_${w},q_auto,${f},c_limit/`);
    return url.toString();
  }

  if (host.endsWith(".imgix.net")) {
    url.searchParams.set("w", String(w));
    url.searchParams.set("q", String(q));
    url.searchParams.set("auto", fmt && fmt !== "auto" ? "compress" : "format,compress");
    if (fmt && fmt !== "auto") url.searchParams.set("fm", fmt);
    url.searchParams.delete("h");
    return url.toString();
  }

  if (host === "cdn.shopify.com" || host.endsWith(".myshopify.com")) {
    const m = url.pathname.match(/^(.*?)(?:_(?:\d+x\d*|x\d+))?(\.(?:jpe?g|png|gif|webp))$/i);
    if (!m) return null;
    url.pathname = `${m[1]}_${w}x${m[2]}`;
    return url.toString();
  }

  if (host === "picsum.photos") {
    const m = url.pathname.match(/^(\/(?:id\/\d+|seed\/[^/]+))\/(\d+)\/(\d+)(.*)$/);
    if (!m) return null;
    const W = Number(m[2]);
    const H = Number(m[3]);
    const nh = Math.max(1, Math.round((H * w) / W));
    url.pathname = `${m[1]}/${w}/${nh}${m[4]}`;
    return url.toString();
  }
  return null;
}

/** True when `src` can be resized without going through the API (known CDN). */
export const isKnownCdn = (src) => !!src && isHttp(src) && rewriteCdn(src, 100, 70) !== null;

/**
 * URL for `src` at width `w` (CSS px × DPR is the caller's job; use srcSet for that).
 * `fmt`: "auto" (default) | "webp" | "avif" | "jpeg".
 */
export function imageUrl(src, { w, q = 70, fmt } = {}) {
  if (!src || typeof src !== "string") return "";
  if (isUploadedImage(src)) return src.startsWith("/") ? `${API_BASE}${src}` : src; // relative: the API may be on another origin
  if (!isHttp(src)) return src; // data:, blob:, relative, protocol-relative: untouched
  if (!w) return src;
  const width = clampW(w);
  const cdn = rewriteCdn(src, width, q, fmt);
  if (cdn) return cdn;
  const p = new URLSearchParams({ url: src, w: String(width), q: String(q) });
  if (fmt) p.set("fmt", fmt);
  return `${API_BASE}/img?${p.toString()}`;
}

/** `srcset` string ("url 320w, url 640w …") or undefined when the URL cannot be resized. */
export function srcSet(src, widths = IMG_WIDTHS, opts = {}) {
  if (!src || typeof src !== "string" || !isHttp(src) || isUploadedImage(src)) return undefined;
  return widths.map((w) => `${imageUrl(src, { ...opts, w })} ${w}w`).join(", ");
}

/** Pick sensible srcset widths for an image that renders up to `maxCssWidth` px wide (covers 1x and 2x). */
export function widthsFor(maxCssWidth) {
  const max = Math.min(3000, Math.ceil(maxCssWidth * 2));
  const list = IMG_WIDTHS.filter((w) => w <= max);
  const next = IMG_WIDTHS.find((w) => w >= max);
  if (next && !list.includes(next)) list.push(next);
  return list.length ? list : [IMG_WIDTHS[0]];
}

/** Tiny blurred preview for known CDNs only (never costs an API round trip). */
export function tinyUrl(src) {
  if (!src || !isHttp(src)) return "";
  return rewriteCdn(src, 24, 30) || "";
}
