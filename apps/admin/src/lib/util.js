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
/** On a hosted admin (<slug>-admin.<domain>) the shop is <slug>.<domain>; localhost is only the development default. */
const derivedStorefront = () => {
  if (typeof window === "undefined") return "";
  const h = window.location.hostname, m = h.match(/^([a-z0-9-]+)-admin\.(.+)$/);
  return m ? `https://${m[1]}.${m[2]}` : "";
};
export const DEFAULT_STOREFRONT_URL = derivedStorefront() || "http://localhost:5173";
export const useStorefrontUrl = () => {
  const [v, set] = useLocalSetting(STOREFRONT_URL_KEY, DEFAULT_STOREFRONT_URL);
  // a saved development address must never win on a real hosted admin
  const fixed = derivedStorefront() && /^https?:\/\/(localhost|127\.0\.0\.1)/.test(v || "") ? derivedStorefront() : v;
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

export const errMsg = (e, fallback = "Something went wrong") => (e && e.message) || fallback;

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

export const MAX_LOGO_BYTES = 200 * 1024;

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

export const MAX_MEDIA_BYTES = 300 * 1024;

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
