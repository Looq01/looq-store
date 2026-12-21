/**
 * Chat / own-payment orders are built entirely in the browser (docs/api.md, v5). Pure functions, no React, no network.
 * Everything that ends up in a message or a link goes through `cleanLine` / `cleanText` first.
 */

export const LIMITS = { name: 80, phone: 20, address: 300, note: 300, title: 120, variant: 80, store: 80, items: 40 };

// control characters, zero-width / bidi overrides and other invisible formatting that could spoof a message
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

/** One line of text: invisible chars removed, whitespace collapsed, capped. */
export function cleanLine(v, max = 200) {
  return String(v ?? "").replace(/[\t\r\n]+/g, " ").replace(INVISIBLE, "").replace(/\s{2,}/g, " ").trim().slice(0, max);
}
/** Multi-line text: newlines kept (max 6 in a row of text), everything else as `cleanLine`. */
export function cleanText(v, max = 300) {
  return String(v ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, " ")
    .replace(INVISIBLE, "")
    .split("\n").map((l) => l.replace(/[ ]{2,}/g, " ").trim()).join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

/** Digits of a phone number; a leading "+" is kept in the display value. */
export const phoneDigits = (v) => String(v ?? "").replace(/\D/g, "");
export const validPhone = (v) => { const d = phoneDigits(v); return d.length >= 8 && d.length <= 15; };
export const cleanPhone = (v) => {
  const s = String(v ?? "").trim();
  const d = phoneDigits(s).slice(0, 15);
  return d ? `${s.startsWith("+") ? "+" : ""}${d}` : "";
};

/* ---------- order ref: LQ- + 6 base32 chars ---------- */
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function newOrderRef() {
  const bytes = new Uint8Array(6);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  return `LQ-${Array.from(bytes, (b) => B32[b & 31]).join("")}`;
}
export const isOrderRef = (v) => /^LQ-[A-Z2-7]{6}$/.test(String(v || ""));

/* ---------- lines ---------- */
/** Cart lines -> plain, sanitised lines. `unit` and `total` are numbers in the cart currency. */
export function normaliseLines(cartLines) {
  return (Array.isArray(cartLines) ? cartLines : []).slice(0, LIMITS.items).map((l) => {
    const qty = Math.max(1, Math.min(999, Math.floor(Number(l.qty) || 1)));
    const unit = Number.isFinite(Number(l.unitPrice)) ? Number(l.unitPrice) : 0;
    return {
      title: cleanLine(l.title, LIMITS.title) || "Item",
      variant: cleanLine(l.variantLabel, LIMITS.variant),
      qty,
      unit,
      total: Number.isFinite(Number(l.lineTotal)) ? Number(l.lineTotal) : Math.round(unit * qty * 100) / 100,
      handle: cleanLine(l.handle, 120),
      productId: cleanLine(l.productId, 120),
      variantId: cleanLine(l.variantId, 120),
    };
  });
}

/** `2 x Name (Variant) - ₹price` */
export const itemLine = (l, money) => `${l.qty} x ${l.title}${l.variant ? ` (${l.variant})` : ""} - ${money(l.total)}`;
export const itemsText = (lines, money) => lines.map((l) => itemLine(l, money)).join("\n");

/* ---------- templates ---------- */
/**
 * Substitute {{placeholders}}. A line whose placeholder has an empty value is dropped whole; unknown placeholders are removed
 * (a line that is nothing but unknown placeholders is dropped too). Values are inserted once, never re-scanned.
 */
export function fillTemplate(template, vars) {
  const out = [];
  for (const line of String(template ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    let drop = false;
    let had = false;
    const text = line.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) => {
      had = true;
      const key = k.toLowerCase();
      if (!Object.prototype.hasOwnProperty.call(vars, key)) return "";
      const v = vars[key];
      if (v === undefined || v === null || String(v).trim() === "") { drop = true; return ""; }
      return String(v);
    });
    if (drop || (had && text.trim() === "")) continue;
    out.push(text.replace(/[ \t]+$/, ""));
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/* ---------- order link (#base64url JSON) ---------- */
const enc = new TextEncoder();
const dec = new TextDecoder();
export function b64urlEncode(str) {
  let bin = "";
  for (const b of enc.encode(str)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function b64urlDecode(s) {
  const b = String(s).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b + "=".repeat((4 - (b.length % 4)) % 4));
  return dec.decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

const MAX_LINK_PAYLOAD = 1800; // keeps the wa.me / t.me URL comfortably under typical limits
/** Compact payload. `customer` carries only what the shopper typed (name, phone, address, note). */
export function orderPayload({ ref, store, lines, total, currency, customer, ts = Date.now() }, level = 0) {
  const items = lines.map((l) => ({
    h: l.handle || undefined,
    v: level < 1 ? l.variant || undefined : undefined,
    q: l.qty,
    p: l.unit,
    t: level < 2 ? l.title : undefined,
  }));
  const c = {};
  for (const k of ["name", "phone", "address", "note"]) if (customer?.[k]) c[k] = level < 3 ? customer[k] : String(customer[k]).slice(0, 60);
  return { ref, store: cleanLine(store, LIMITS.store), items, total, cur: currency, customer: c, ts };
}
/** Hash string (without "#"); shrinks the payload step by step if it would make the URL too long. */
export function encodeOrder(args) {
  let s = "";
  for (let level = 0; level <= 3; level += 1) {
    s = b64urlEncode(JSON.stringify(orderPayload(args, level)));
    if (s.length <= MAX_LINK_PAYLOAD) break;
  }
  return s;
}
export const orderLink = (origin, args) => `${origin.replace(/\/+$/, "")}/o#${encodeOrder(args)}`;

const num = (v, max = 1e9) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? v : null);
const txt = (v, n) => (typeof v === "string" ? cleanLine(v, n) : "");
/**
 * Read an order hash back for DISPLAY only. Returns null for anything that is not a well-formed order.
 * Every field is type-checked, trimmed and capped; nothing from the hash is ever used as a URL, key or markup.
 */
export function decodeOrder(hash) {
  try {
    const raw = String(hash || "").replace(/^#/, "");
    if (!raw || raw.length > 12000 || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
    const o = JSON.parse(b64urlDecode(raw));
    if (!o || typeof o !== "object" || Array.isArray(o) || !Array.isArray(o.items)) return null;
    const items = o.items.slice(0, LIMITS.items).map((i) => {
      if (!i || typeof i !== "object") return null;
      const q = num(i.q, 9999);
      const p = num(i.p);
      if (q === null || p === null) return null;
      return { title: txt(i.t, LIMITS.title) || txt(i.h, LIMITS.title) || "Item", variant: txt(i.v, LIMITS.variant), qty: Math.max(1, Math.floor(q)), unit: p };
    }).filter(Boolean);
    if (!items.length) return null;
    const total = num(o.total);
    const c = o.customer && typeof o.customer === "object" ? o.customer : {};
    return {
      ref: typeof o.ref === "string" && isOrderRef(o.ref) ? o.ref : "",
      store: txt(o.store, LIMITS.store),
      items,
      total: total === null ? Math.round(items.reduce((t, i) => t + i.unit * i.qty, 0) * 100) / 100 : total,
      currency: typeof o.cur === "string" && /^[A-Z]{3}$/.test(o.cur) ? o.cur : "INR",
      customer: { name: txt(c.name, LIMITS.name), phone: txt(c.phone, LIMITS.phone), address: cleanText(typeof c.address === "string" ? c.address : "", LIMITS.address), note: cleanText(typeof c.note === "string" ? c.note : "", LIMITS.note) },
      ts: typeof o.ts === "number" && Number.isFinite(o.ts) ? o.ts : 0,
    };
  } catch {
    return null;
  }
}

/* ---------- outgoing URLs ---------- */
export const waUrl = (number, text) => `https://wa.me/${phoneDigits(number)}?text=${encodeURIComponent(text)}`;
export const tgUserUrl = (username) => `https://t.me/${encodeURIComponent(String(username).replace(/^@/, "").trim())}`;
export const tgShareUrl = (link, text) => `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;

/** UPI deep link (INR only). The `@` in the VPA stays readable; everything else is encoded. */
export function upiUrl({ upiId, name, amount, ref }) {
  const pa = encodeURIComponent(String(upiId).trim()).replace(/%40/g, "@");
  return `upi://pay?pa=${pa}&pn=${encodeURIComponent(cleanLine(name, 60) || "Store")}&am=${Number(amount).toFixed(2)}&cu=INR&tn=${encodeURIComponent(ref)}`;
}

/** Payment link with the order ref attached where that is known to be harmless; otherwise unchanged (the UI shows the ref). */
export function linkWithRef(link, ref) {
  try {
    const u = new URL(String(link).trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return "";
    const host = u.hostname.toLowerCase();
    if (/(^|\.)(rzp\.io|razorpay\.com)$/.test(host)) return u.toString(); // Razorpay hosted pages ignore unknown params
    if (host === "buy.stripe.com") u.searchParams.set("client_reference_id", ref);
    else u.searchParams.set("ref", ref);
    return u.toString();
  } catch {
    return "";
  }
}

/** True for phones/tablets that can hand a upi:// link to an installed app. */
export const isMobileDevice = () =>
  typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "") && (typeof matchMedia === "function" ? matchMedia("(pointer: coarse)").matches : true);

/** Start copying (call straight from a click so it keeps the user gesture). Resolves true/false, never throws. */
export function copyText(text) {
  const legacy = () => {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch { return false; }
  };
  try {
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text).then(() => true, () => legacy());
  } catch { /* fall through */ }
  return Promise.resolve(legacy());
}

/** window.open from a click handler; if the browser blocks the pop-up, navigate this tab instead. */
export function openOrNavigate(url) {
  if (!/^(https?:|upi:)/i.test(String(url))) return false; // never javascript:, data: and friends
  let w = null;
  try { w = window.open(url, "_blank"); } catch { w = null; }
  if (w) { try { w.opener = null; } catch { /* cross-origin already */ } return true; }
  window.location.assign(url);
  return false;
}

/**
 * The whole outgoing chat message + the order link, from the store template. `customer` must already be sanitised
 * (see CustomerForm.cleanCustomer). `money(n)` formats in the cart currency.
 */
export function buildChatMessage({ template, storeName, ref, lines, total, currency, customer, origin, money, ts }) {
  const store = cleanLine(storeName, LIMITS.store) || "the store";
  const link = orderLink(origin, { ref, store, lines, total, currency, customer: customer || {}, ts });
  const text = fillTemplate(String(template || "").slice(0, 2000), {
    store_name: store,
    order_ref: ref,
    items: itemsText(lines, money),
    total: money(total),
    customer_name: customer?.name || "",
    customer_phone: customer?.phone || "",
    customer_address: customer?.address || "",
    note: customer?.note || "",
    order_link: link,
  });
  return { text, link };
}
