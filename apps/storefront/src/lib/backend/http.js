/**
 * Low-level HTTP shared by every backend. No React, no state.
 * `ApiError` is the one error type the UI understands (status, code, message, details; `isNetwork`).
 */
export const API_BASE = (import.meta.env.VITE_STORE_API_URL || "").replace(/\/+$/, "");

export const storage = {
  get(k) { try { return window.localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { window.localStorage.setItem(k, v); } catch { /* private mode */ } },
  del(k) { try { window.localStorage.removeItem(k); } catch { /* ignore */ } },
};

export class ApiError extends Error {
  constructor({ status = 0, code = "error", message = "Something went wrong", details, retryAfter } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfter = retryAfter;
  }
  /** No response at all, or a gateway/proxy that could not reach the server. */
  get isNetwork() { return this.status === 0 || this.status === 502 || this.status === 503 || this.status === 504; }
}

export const FRIENDLY = {
  0: "We can't reach the store right now. Check your connection and try again.",
  404: "We couldn't find that.",
  502: "We can't reach the store right now. Check your connection and try again.",
  503: "We can't reach the store right now. Check your connection and try again.",
  504: "We can't reach the store right now. Check your connection and try again.",
  429: "Too many requests. Please wait a moment and try again.",
  500: "Something went wrong on our side. Please try again.",
};

/** URL query string. Arrays become `key[]=a&key[]=b` when `bracket`, else comma-joined. Empty values are skipped. */
export function qs(query, { bracket = false } = {}) {
  if (!query) return "";
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "" || Number.isNaN(v)) continue;
    if (Array.isArray(v)) {
      if (!v.length) continue;
      if (bracket) v.forEach((x) => p.append(`${k}[]`, String(x)));
      else p.set(k, v.join(","));
    } else p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Pull `{code,message,details}` out of either our error envelope or Medusa's `{type,message}`. */
function errorFrom(status, data, headers) {
  const e = data?.error && typeof data.error === "object" ? data.error : data && typeof data === "object" ? { code: data.type || data.code, message: data.message, details: data.details } : {};
  const ra = Number(headers?.get?.("Retry-After")) || Number(e.retryAfterSeconds) || Number(e.details?.retryAfterSeconds) || Number(data?.retryAfterSeconds) || undefined;
  return new ApiError({
    status,
    code: e.code || `http_${status}`,
    message: (typeof e.message === "string" && e.message) || FRIENDLY[status] || FRIENDLY[500],
    details: e.details,
    retryAfter: ra,
  });
}

/** fetch + timeout + JSON + error normalisation. `url` is absolute (or root-relative for same-origin). */
export async function rawRequest(method, url, { body, headers, signal, timeoutMs = 15000, credentials = "include" } = {}) {
  const h = { Accept: "application/json", ...headers };
  if (body !== undefined) h["Content-Type"] = "application/json";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new Error("timeout")), timeoutMs);
  const onAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  let res;
  try {
    res = await fetch(url, { method, credentials, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined, signal: ctrl.signal });
  } catch (e) {
    if (signal?.aborted) throw e; // caller cancelled on purpose
    throw new ApiError({ status: 0, code: "network", message: FRIENDLY[0] });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
  let data = null;
  try {
    const text = await res.text();
    data = text ? JSON.parse(text) : null;
  } catch { /* non-JSON body */ }
  if (!res.ok) throw errorFrom(res.status, data, res.headers);
  return data;
}

/* ---------- cart + order identity kept on this device (looq backend; medusa marks its local orders the same way) ---------- */
const CART_KEY = "looq.cartId";
const TOKENS_KEY = "looq.orderTokens";

export const getCartId = () => storage.get(CART_KEY);
export const setCartId = (id) => (id ? storage.set(CART_KEY, id) : storage.del(CART_KEY));

/** localStorage is user/extension-writable: only a plain object of string values is accepted. */
function readTokens() {
  try {
    const v = JSON.parse(storage.get(TOKENS_KEY) || "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([k, t]) => typeof t === "string" && k !== "__proto__"));
  } catch { return {}; }
}
export const getOrderToken = (orderId) => { const t = readTokens(); return Object.prototype.hasOwnProperty.call(t, orderId) ? t[orderId] : null; };
export function setOrderToken(orderId, token) {
  if (!orderId || !token) return;
  const all = readTokens();
  all[orderId] = token;
  const keys = Object.keys(all);
  if (keys.length > 25) delete all[keys[0]];
  storage.set(TOKENS_KEY, JSON.stringify(all));
}
