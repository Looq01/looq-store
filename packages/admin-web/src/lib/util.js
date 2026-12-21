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
export const DEFAULT_STOREFRONT_URL = "http://localhost:5173";
export const useStorefrontUrl = () => useLocalSetting(STOREFRONT_URL_KEY, DEFAULT_STOREFRONT_URL);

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
