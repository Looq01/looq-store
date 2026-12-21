/**
 * Where the shopper's credentials live.
 * - Cookie mode (default, looq backend): the session is an httpOnly cookie we cannot read. Only the CSRF token (public by design)
 *   is kept in memory, and it is sent as `X-CSRF-Token` on state-changing requests.
 * - Bearer mode (`VITE_AUTH_MODE=bearer`, for static hosting on another site): the access token is kept in memory + sessionStorage.
 * - Medusa: the customer JWT is kept in memory + sessionStorage.
 * Nothing here ever touches localStorage (tokens must not outlive the tab) and nothing is baked into the bundle.
 */
export const AUTH_MODE = import.meta.env.VITE_AUTH_MODE === "bearer" ? "bearer" : "cookie";

const BEARER_KEY = "looq.auth.bearer";
const MEDUSA_KEY = "looq.medusa.token";

const ss = {
  get(k) { try { return window.sessionStorage.getItem(k) || ""; } catch { return ""; } },
  set(k, v) { try { if (v) window.sessionStorage.setItem(k, v); else window.sessionStorage.removeItem(k); } catch { /* private mode */ } },
};

let csrf = "";
let bearer = ss.get(BEARER_KEY);
let medusa = ss.get(MEDUSA_KEY);

export const getCsrf = () => csrf;
export const setCsrf = (t) => { csrf = t || ""; };
export const getBearer = () => bearer;
export const setBearer = (t) => { bearer = t || ""; ss.set(BEARER_KEY, bearer); };
export const getMedusaToken = () => medusa;
export const setMedusaToken = (t) => { medusa = t || ""; ss.set(MEDUSA_KEY, medusa); };

/** API paths that depend on who the shopper is (everything else stays a plain, preflight-free GET). */
const IDENTITY = /^\/api\/(auth|account|cart|checkout|orders)(\/|$)/;

/** Headers the looq API expects for identity (CSRF for cookie sessions, bearer token otherwise). */
export function identityHeaders(method, path) {
  const h = {};
  if (!IDENTITY.test(path)) return h;
  if (bearer) h.Authorization = `Bearer ${bearer}`;
  if (csrf && method !== "GET" && method !== "HEAD" && !bearer) h["X-CSRF-Token"] = csrf;
  return h;
}

/** Only same-origin absolute paths may be used as a post-login destination. */
export function safeNext(next, fallback = "/") {
  const s = String(next || "");
  if (!s.startsWith("/") || s.startsWith("//") || s.startsWith("/\\") || /[\r\n]/.test(s)) return fallback;
  try {
    const u = new URL(s, window.location.origin);
    if (u.origin !== window.location.origin) return fallback;
    return `${u.pathname}${u.search}${u.hash}`;
  } catch { return fallback; }
}
