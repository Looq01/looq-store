/** Small pure helpers. */

export const cx = (...a) => a.filter(Boolean).join(" ");

export const pluralize = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
export const isHex = (v) => typeof v === "string" && HEX.test(v.trim());

/** Readable text colour (white or near-black) for a hex background. */
export function readableInk(hex) {
  if (!isHex(hex)) return "#ffffff";
  let h = hex.trim().slice(1);
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return L > 0.5 ? "#111111" : "#ffffff";
}

/** Only allow safe href schemes from admin-provided config. Returns "" when unsafe/empty. */
export function safeHref(u) {
  const s = String(u || "").trim();
  if (!s) return "";
  // browsers delete tab/CR/LF inside a URL, so "/<tab>/host" becomes "//host"; "/\\host" is also read as "//host"
  if (s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") && !/[\u0000-\u001f\u007f]/.test(s)) return s;
  if (/^(https?:|mailto:|tel:)/i.test(s)) return s;
  return "";
}
/** Stricter variant for text we do not control (assistant answers): in-store paths and http(s) only, no mailto/tel. */
export function safeWebHref(u) {
  const h = safeHref(u);
  return h && (h.startsWith("/") || /^https?:\/\//i.test(h)) ? h : "";
}
export const isInternal = (href) => href.startsWith("/");

const SOCIAL_BASE = {
  instagram: "https://instagram.com/",
  facebook: "https://facebook.com/",
  x: "https://x.com/",
  youtube: "https://youtube.com/",
  pinterest: "https://pinterest.com/",
};
/** Accepts full URLs or @handles. */
export function socialHref(kind, value) {
  const v = String(value || "").trim();
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v;
  if (/^@?[\w.\-/]+$/.test(v)) return (SOCIAL_BASE[kind] || "") + v.replace(/^@/, "");
  return "";
}

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());

export const available = (variant) => variant.stock === null || variant.stock === undefined || variant.stock > 0;

export function formatDate(iso) {
  try {
    return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
  } catch {
    return "";
  }
}
export function formatDateTime(iso) {
  try {
    return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
  } catch {
    return "";
  }
}

/** A sensible round budget for "gifts under …" examples in the store's currency. */
export const exampleBudget = (currency) => (currency === "INR" ? 2000 : 50);

export const newKey = () =>
  (globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
