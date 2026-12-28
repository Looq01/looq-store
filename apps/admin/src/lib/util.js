import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/** Data loader. Keeps previous data while reloading (pagination without flashing). */
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.resolve()
      .then(() => fnRef.current())
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState((s) => ({ data: s.data, error, loading: false })));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const setData = useCallback((d) => setState((s) => ({ ...s, data: typeof d === "function" ? d(s.data) : d })), []);
  return { ...state, reload, setData };
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/* ---- tiny localStorage-backed setting store (storefront URL) ---- */
const listeners = new Set();
export function useLocalSetting(key, fallback) {
  const subscribe = useCallback((cb) => {
    listeners.add(cb);
    window.addEventListener("storage", cb);
    return () => { listeners.delete(cb); window.removeEventListener("storage", cb); };
  }, []);
  const value = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
  }, () => fallback);
  const set = useCallback((v) => {
    try { if (v) localStorage.setItem(key, v); else localStorage.removeItem(key); } catch { /* blocked */ }
    listeners.forEach((l) => l());
  }, [key]);
  return [value, set];
}
export const STOREFRONT_URL_KEY = "looq.storefrontUrl";
/** On a hosted admin (<slug>-admin.<domain>) the shop is <slug>.<domain>. Only that exact pattern is rewritten; anything else (ports, plain domains) returns "". */
const derivedStorefront = () => {
  if (typeof window === "undefined") return "";
  const { hostname, port, protocol } = window.location;
  if (port) return ""; // dev server: the storefront lives on another port we can't derive
  const labels = hostname.split(".");
  if (labels.length < 3 || !/^[a-z0-9-]+-admin$/.test(labels[0]) || labels[0].length <= 6) return "";
  labels[0] = labels[0].slice(0, -"-admin".length);
  return `${protocol}//${labels.join(".")}`;
};
const ENV_STOREFRONT_URL = String(import.meta.env.VITE_STOREFRONT_URL || "").replace(/\/+$/, "");
/** Explicit build setting > derived from the admin host > localhost in dev only. Empty = unknown (links are hidden). */
export const DEFAULT_STOREFRONT_URL = ENV_STOREFRONT_URL || derivedStorefront() || (import.meta.env.DEV ? "http://localhost:5173" : "");
export const useStorefrontUrl = () => {
  const [v, set] = useLocalSetting(STOREFRONT_URL_KEY, DEFAULT_STOREFRONT_URL);
  // a saved development address must never win on a real hosted admin
  const real = ENV_STOREFRONT_URL || derivedStorefront();
  const fixed = real && /^https?:\/\/(localhost|127\.0\.0\.1)/.test(v || "") ? real : v;
  return [fixed, set];
};

/** Only http(s) links are opened. Blocks javascript: etc. */
export const safeHttpUrl = (u) => {
  try {
    const url = new URL(u);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : "";
  } catch { return ""; }
};

const dtf = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const dtft = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const fmtDate = (iso) => { const d = new Date(iso); return Number.isNaN(+d) ? "—" : dtf.format(d); };
export const fmtDateTime = (iso) => { const d = new Date(iso); return Number.isNaN(+d) ? "—" : dtft.format(d); };
export const fmtNum = (n) => new Intl.NumberFormat("en-IN").format(n ?? 0);

/** "field: message" lines from a server validation error (`error.details.fieldErrors`), first few only. */
export const fieldErrorText = (e, max = 3) => {
  const fe = e?.details?.fieldErrors;
  if (!fe || typeof fe !== "object") return "";
  const rows = Object.entries(fe)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.filter(Boolean).join(", ") : String(v ?? "")}`)
    .filter((r) => !r.endsWith(": "));
  if (!rows.length) return "";
  return rows.slice(0, max).join("; ") + (rows.length > max ? `; +${rows.length - max} more` : "");
};
export const errMsg = (e, fallback = "Something went wrong") => {
  const base = (e && e.message) || fallback;
  const fields = fieldErrorText(e);
  return fields ? `${base} (${fields})` : base;
};

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch { return false; }
  }
}

export function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Could not read that file"));
    r.readAsDataURL(file);
  });
}
export const readAsBuffer = (file) => file.arrayBuffer();

/** Logo / favicon: the server accepts an https URL or a PNG/SVG data URI of at most 60000 characters (~45 KB). */
export const MAX_LOGO_CHARS = 60000;
export const MAX_LOGO_BYTES = Math.floor(MAX_LOGO_CHARS * 0.75);
/** Homepage images: the server accepts data:image/(png|jpeg|webp) up to 150 KB. We stay a little under it (counted in data-URL characters). */
export const MAX_MEDIA_BYTES = 150 * 1000;
/** Biggest file we'll even try to shrink in the browser. */
export const MAX_IMAGE_INPUT_BYTES = 12 * 1024 * 1024;

/**
 * Reads an image file and returns a data: URL that is at most `maxChars` long, downscaling / re-encoding in a canvas when needed.
 * `keep` lists MIME types returned untouched when they already fit; `mimes` are the encodings tried (in order) when shrinking.
 * Throws a plain-language Error when it can't be made small enough.
 */
export async function fitImageDataUrl(file, { maxChars, keep = [], mimes = ["image/webp", "image/jpeg"], maxDim = 1600 } = {}) {
  const src = await readAsDataUrl(file);
  if (keep.includes(file.type) && src.length <= maxChars) return src;
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("That file isn't an image we can read."));
    i.src = src;
  });
  const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
  if (!w0 || !h0) throw new Error("That file isn't an image we can read.");
  let scale = Math.min(1, maxDim / Math.max(w0, h0));
  for (let step = 0; step < 8; step++) {
    const w = Math.max(1, Math.round(w0 * scale)), h = Math.max(1, Math.round(h0 * scale));
    for (const mime of mimes) {
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Your browser can't resize images. Paste a hosted URL instead.");
      if (mime === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
      ctx.drawImage(img, 0, 0, w, h);
      for (const q of mime === "image/png" ? [undefined] : [0.85, 0.7, 0.55, 0.4]) {
        const out = canvas.toDataURL(mime, q);
        if (!out.startsWith(`data:${mime}`)) break; // this browser can't encode that type
        if (out.length <= maxChars) return out;
      }
    }
    scale *= 0.75;
  }
  throw new Error(`That image is still over ${Math.round(maxChars * 0.75 / 1024)} KB after shrinking it. Use a simpler or smaller image, or paste a hosted URL instead.`);
}

/* ---- colour contrast (accent vs white text) ---- */
export function contrastWithWhite(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return 1.05 / (L + 0.05);
}
export const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || "");

/* ---- colours (hex / rgb(a) only, matches what the server accepts from the admin) ---- */
export const isCssColor = (v) => {
  const s = (v || "").trim();
  if (!s) return true; // empty = default
  return /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s)
    || /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/i.test(s);
};

/** -> [r,g,b] or null */
export function parseColor(v) {
  const s = (v || "").trim();
  let m = /^#([0-9a-f]{3,4})$/i.exec(s);
  if (m) { const h = m[1]; return [0, 1, 2].map((i) => parseInt(h[i] + h[i], 16)); }
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s);
  if (m) { const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i.exec(s);
  if (m) return [+m[1], +m[2], +m[3]].map((x) => Math.min(255, x));
  return null;
}
const lum = ([r, g, b]) => {
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
/** WCAG contrast ratio between two colours (null when either can't be parsed). */
export function contrastRatio(a, b) {
  const ca = parseColor(a); const cb = parseColor(b);
  if (!ca || !cb) return null;
  const [hi, lo] = [lum(ca), lum(cb)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** "#rrggbb" for <input type=color>, or fallback. */
export function toHex6(v, fallback = "#ffffff") {
  const c = parseColor(v);
  if (!c) return fallback;
  return `#${c.map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

/* ---- urls ---- */
export const isHttpUrl = (u) => !!safeHttpUrl((u || "").trim());
export const isHttpsUrl = (u) => { try { return new URL((u || "").trim()).protocol === "https:"; } catch { return false; } };
/** Media source: http(s) URL or an inline data:image. */
export const isMediaUrl = (u) => { const s = (u || "").trim(); return isHttpUrl(s) || /^data:image\/(png|jpe?g|gif|webp|avif|svg\+xml);base64,/i.test(s); };
/** Link target: site-relative path or http(s) URL. */
export const isLinkHref = (u) => { const s = (u || "").trim(); return !s || (s.startsWith("/") && !s.startsWith("//")) || isHttpUrl(s); };

export const uid = (p = "x") => `${p}-${Math.random().toString(36).slice(2, 8)}`;
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const stable = (o) => JSON.stringify(o);

/** matchMedia as state. */
export function useMedia(query) {
  const [m, setM] = useState(() => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false));
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(query);
    const h = () => setM(mq.matches);
    h();
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, [query]);
  return m;
}

/* ---- immutable deep set by path ("hero.title", "/hero/title", "footer.columns.0.title") ---- */
const BAD_SEG = new Set(["__proto__", "constructor", "prototype"]);
export function pathSegments(path) {
  const s = String(path ?? "").trim();
  const segs = (s.startsWith("/") ? s.slice(1).split("/") : s.split(".")).map((x) => x.trim()).filter(Boolean);
  if (!segs.length || segs.some((x) => BAD_SEG.has(x))) return null;
  return segs;
}
export function getByPath(obj, path) {
  const segs = Array.isArray(path) ? path : pathSegments(path);
  if (!segs) return undefined;
  let cur = obj;
  for (const k of segs) { if (cur == null || typeof cur !== "object") return undefined; cur = cur[k]; }
  return cur;
}
/** Returns a new object with `value` at `path`; null when the path is unsafe or crosses a non-container. */
export function setByPath(obj, path, value) {
  const segs = Array.isArray(path) ? path : pathSegments(path);
  if (!segs) return null;
  const rec = (node, i) => {
    const k = segs[i];
    const isArr = Array.isArray(node);
    if (isArr && !/^\d+$/.test(k)) return null;
    const base = isArr ? [...node] : { ...node };
    if (i === segs.length - 1) { base[k] = value; return base; }
    const child = node[k];
    if (child === undefined || child === null) return null; // never invent containers
    if (typeof child !== "object") return null;
    const next = rec(child, i + 1);
    if (!next) return null;
    base[k] = next;
    return base;
  };
  return rec(obj, 0);
}

/** Seconds left until `until` (ms epoch), ticking each second. 0 when done. */
export function useCountdown(until) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until || until <= Date.now()) return undefined;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [until]);
  return until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
}
export const fmtClock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/**
 * Warn before leaving with unsaved work: tab close/reload (beforeunload) and in-app link clicks.
 * (Browser back/forward is covered by beforeunload only.)
 */
export function useUnsavedGuard(dirty, message = "You have unsaved changes. Leave without saving?") {
  useEffect(() => {
    if (!dirty) return undefined;
    const before = (e) => { e.preventDefault(); e.returnValue = ""; };
    const click = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      let url;
      try { url = new URL(a.href, window.location.href); } catch { return; }
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      if (!window.confirm(message)) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener("beforeunload", before);
    document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", before); document.removeEventListener("click", click, true); };
  }, [dirty, message]);
}
