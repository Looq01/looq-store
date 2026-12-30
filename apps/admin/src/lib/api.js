import { toast } from "@looq-store/shared/ui";
import { httpMessage, logFailure } from "./httpError";

/** Base URL of the platform API. Empty = same origin (Vite dev proxy / reverse proxy). Set at BUILD time. */
export const API_BASE = (import.meta.env.VITE_STORE_API_URL || "").replace(/\/+$/, "");
/** Absolute API origin (shown to owners, e.g. the Google redirect URI). */
export const apiOrigin = () => API_BASE || (typeof window !== "undefined" ? window.location.origin : "");
/** The one place the admin assistant endpoint lives. */
export const ASSISTANT_PATH = "/api/admin/assistant";

/* ------------------------------------------------------------------ session
 * Bearer mode: the admin is usually hosted on another origin than the API, so we log in with
 * `X-Auth-Mode: bearer`, keep the access token in sessionStorage ONLY and send `Authorization: Bearer`
 * (no CSRF needed). Cookie mode is a fallback used only after "Continue with Google" (the API sets its
 * session cookie in that flow); it needs `X-CSRF-Token` on writes.
 */
const TOKEN_KEY = "looq.accessToken";
const MODE_KEY = "looq.authMode";
let csrf = "";
const ss = {
  get: (k) => { try { return sessionStorage.getItem(k) || ""; } catch { return ""; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* storage blocked */ } },
  del: (k) => { try { sessionStorage.removeItem(k); } catch { /* storage blocked */ } },
};
export const session = {
  token: () => ss.get(TOKEN_KEY),
  mode: () => (ss.get(TOKEN_KEY) ? "bearer" : ss.get(MODE_KEY) === "cookie" ? "cookie" : "none"),
  setToken: (t) => { ss.set(TOKEN_KEY, t); ss.del(MODE_KEY); },
  setCookieMode: (csrfToken) => { ss.del(TOKEN_KEY); ss.set(MODE_KEY, "cookie"); csrf = csrfToken || ""; },
  clear: () => { ss.del(TOKEN_KEY); ss.del(MODE_KEY); csrf = ""; },
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
  return () => { if (onUnauthorized === fn) onUnauthorized = () => {}; };
};

export class ApiError extends Error {
  constructor(status, code, message, details, retryAfter) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    /** seconds, on 429 */
    this.retryAfter = retryAfter;
  }
}

let lastRateToast = 0;

async function request(path, { method = "GET", json, raw, headers = {}, auth = true, adminKey, bearerLogin = false, silent401 = false, quiet429 = false, response = "json", signal, cookies } = {}) {
  const h = { Accept: "application/json", ...headers };
  const mode = session.mode();
  let credentials = cookies ? "include" : "omit";
  const sendsSession = auth && !adminKey && mode !== "none";
  if (auth && !adminKey) {
    if (mode === "bearer") h.Authorization = `Bearer ${session.token()}`;
    else if (mode === "cookie") {
      credentials = "include";
      if (method !== "GET" && method !== "HEAD" && csrf) h["X-CSRF-Token"] = csrf;
    }
  }
  if (bearerLogin) h["X-Auth-Mode"] = "bearer";
  if (adminKey) h["X-Admin-Key"] = adminKey; // one-time setup key: sent for this single call, never stored
  let body;
  if (json !== undefined) { h["Content-Type"] = "application/json"; body = JSON.stringify(json); }
  else if (raw !== undefined) { h["Content-Type"] = "application/octet-stream"; body = raw; }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { method, headers: h, body, signal, credentials, cache: "no-store" });
  } catch (e) {
    if (e?.name === "AbortError") throw e;
    throw new ApiError(0, "network", `Can't reach the platform API${API_BASE ? ` at ${API_BASE}` : ""}. Check your connection or the API address.`);
  }

  if (!res.ok) {
    let payload = null;
    try { payload = await res.json(); } catch { /* not json */ }
    const err = payload?.error || {};
    const retry = Number(err.details?.retryAfterSeconds ?? err.retryAfterSeconds ?? payload?.retryAfterSeconds ?? res.headers.get("retry-after"));
    if (res.status === 401 && sendsSession && !silent401) onUnauthorized();
    if (res.status === 429 && !quiet429 && Date.now() - lastRateToast > 3000) {
      lastRateToast = Date.now();
      toast.warning("Too many requests — please wait a moment and try again.");
    }
    logFailure(method, path, res.status, err.code);
    throw new ApiError(
      res.status,
      err.code || (res.status === 401 ? "unauthorized" : res.status === 403 ? "forbidden" : res.status === 429 ? "rate_limited" : "error"),
      err.message || httpMessage(res.status),
      err.details,
      Number.isFinite(retry) && retry > 0 ? retry : undefined
    );
  }
  if (response === "blob") {
    const cd = res.headers.get("content-disposition") || "";
    const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
    return { blob: await res.blob(), filename: m ? decodeURIComponent(m[1]) : null };
  }
  if (res.status === 204) return null;
  try { return await res.json(); } catch { return null; }
}

/** Raw-body PUT that can report upload progress (fetch can't). Same session rules and error shape as request(). */
function putWithProgress(path, blob, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", `${API_BASE}${path}`);
    const mode = session.mode();
    if (mode === "bearer") x.setRequestHeader("Authorization", `Bearer ${session.token()}`);
    else if (mode === "cookie") {
      x.withCredentials = true;
      if (csrf) x.setRequestHeader("X-CSRF-Token", csrf);
    }
    x.setRequestHeader("Accept", "application/json");
    x.setRequestHeader("Content-Type", "application/octet-stream");
    x.timeout = 120000;
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
    x.onload = () => {
      let body = null;
      try { body = JSON.parse(x.responseText); } catch { /* not json */ }
      if (x.status >= 200 && x.status < 300) return resolve(body);
      if (x.status === 401 && mode !== "none") onUnauthorized();
      const err = body?.error || {};
      logFailure("PUT", path, x.status, err.code);
      reject(new ApiError(x.status, err.code || "error", err.message || httpMessage(x.status), err.details));
    };
    x.onerror = x.ontimeout = () => reject(new ApiError(0, "network", "The upload was interrupted. Check your connection and try again."));
    x.send(blob);
  });
}

const qs = (params = {}) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") p.set(k, String(v)); });
  const s = p.toString();
  return s ? `?${s}` : "";
};
const enc = encodeURIComponent;
/** Tolerate `{ items: [] }`, `{ users: [] }` or a bare array. */
export const listOf = (r, ...keys) => (Array.isArray(r) ? r : keys.map((k) => r?.[k]).find(Array.isArray) || r?.items || []);

export const api = {
  /* ---- auth (public + session) ---- */
  tenantPublic: () => request("/api/tenant/public", { auth: false }),
  authProviders: () => request("/api/auth/providers", { auth: false }),
  login: (email, password) => request("/api/auth/login", { method: "POST", json: { email, password }, auth: false, bearerLogin: true, quiet429: true }),
  logout: () => request("/api/auth/logout", { method: "POST", silent401: true }),
  me: (opts = {}) => request("/api/auth/me", { silent401: true, ...opts }),
  forgot: (email) => request("/api/auth/forgot", { method: "POST", json: { email }, auth: false, quiet429: true }),
  reset: (token, password) => request("/api/auth/reset", { method: "POST", json: { token, password }, auth: false, quiet429: true }),
  resendVerification: (email) => request("/api/auth/resend", { method: "POST", json: { email }, auth: false, quiet429: true }),
  /** First run: creates the first admin. `setupKey` (ADMIN_KEY) is sent as X-Admin-Key for this one call and never stored. */
  bootstrapAdmin: (setupKey, body) => request("/api/admin/bootstrap-admin", { method: "POST", json: body, adminKey: setupKey, bearerLogin: true, quiet429: true }),
  googleStartUrl: (redirect = "/?signin=google") => `${API_BASE}/api/auth/google/start${qs({ redirect, app: "admin" })}`,

  /* ---- hosted-plan billing (the owner pays looq store; card or UPI AutoPay via Razorpay) ---- */
  billing: () => request("/api/admin/billing"),
  billingSubscribe: () => request("/api/admin/billing/subscribe", { method: "POST", json: {} }),
  billingVerify: (proof) => request("/api/admin/billing/verify", { method: "POST", json: proof }),
  billingCancel: () => request("/api/admin/billing/cancel", { method: "POST", json: {} }),

  /* ---- admin: overview + source ---- */
  ping: () => request("/api/admin/ping", { silent401: true }),
  stats: () => request("/api/admin/stats"),
  source: () => request("/api/admin/source"),
  validateSource: () => request("/api/admin/source/validate", { method: "POST" }),
  template: (format) => request(`/api/admin/source/template${qs({ format })}`, { response: "blob" }),
  sourceConfig: () => request("/api/admin/source/config"),
  saveSourceConfig: (cfg) => request("/api/admin/source/config", { method: "PUT", json: cfg }),

  /* ---- Connect Google Sheet (OAuth drive.file + Picker); the robot e-mail flow above stays as the fallback ---- */
  googleSheetsStatus: () => request("/api/admin/google/sheets/status"),
  /** Returns { url }: send the browser there (Google's consent screen); it comes back to `returnTo` with ?google=connected|error. */
  googleSheetsConnect: (returnTo) => request("/api/admin/google/sheets/connect", { method: "POST", json: { returnTo } }),
  /** { accessToken (short-lived), apiKey, appId, googleEmail } for the Google Picker. */
  googleSheetsPicker: () => request("/api/admin/google/sheets/picker"),
  googleSheetsSelect: (spreadsheetId, name) => request("/api/admin/google/sheets/select", { method: "POST", json: { spreadsheetId, name } }),
  googleSheetsDisconnect: () => request("/api/admin/google/sheets/connection", { method: "DELETE" }),

  /* ---- product photos: kept in the owner's Google Drive, never written into their sheet ---- */
  images: () => request("/api/admin/images"),
  /** Start (checks the Google connection, type, size, Drive space), then send the bytes. Resolves to the stored image. */
  uploadImage: async (blob, name, onProgress) => {
    const { uploadId } = await request("/api/admin/images/uploads", { method: "POST", json: { name, type: blob.type, size: blob.size } });
    return (await putWithProgress(`/api/admin/images/uploads/${enc(uploadId)}`, blob, onProgress)).image;
  },
  deleteImage: (imageId) => request(`/api/admin/images/${enc(imageId)}`, { method: "DELETE" }),
  productImages: (id) => request(`/api/admin/products/${enc(id)}/images`),
  /** `option` = { name, value } for the photo of one option value; null for a photo of the product. */
  attachImage: (id, imageId, option) => request(`/api/admin/products/${enc(id)}/images`, { method: "POST", json: { imageId, ...(option ? { option } : {}) } }),
  detachImage: (id, imageId, option) => request(`/api/admin/products/${enc(id)}/images/${enc(imageId)}${qs({ option: option?.name, value: option?.value })}`, { method: "DELETE" }),

  /* ---- column mapping ---- */
  mapping: (signal) => request("/api/admin/source/mapping", { signal }),
  checkMapping: () => request("/api/admin/source/mapping/check", { method: "POST" }),
  previewMapping: (draft, signal) => request("/api/admin/source/mapping/preview", { method: "POST", json: draft, signal }),
  saveMapping: (draft) => request("/api/admin/source/mapping", { method: "PUT", json: draft }),
  mappingHistory: () => request("/api/admin/source/mapping/history"),

  /* ---- products / orders ---- */
  products: (params) => request(`/api/admin/products${qs(params)}`),
  createProduct: (p) => request("/api/admin/products", { method: "POST", json: p }),
  updateProduct: (id, p) => request(`/api/admin/products/${enc(id)}`, { method: "PUT", json: p }),
  deleteProduct: (id) => request(`/api/admin/products/${enc(id)}`, { method: "DELETE" }),
  adjustStock: (id, body) => request(`/api/admin/products/${enc(id)}/stock`, { method: "PATCH", json: body }),

  orders: (params) => request(`/api/admin/orders${qs(params)}`),
  order: (id) => request(`/api/admin/orders/${enc(id)}`),
  setOrderStatus: (id, status) => request(`/api/admin/orders/${enc(id)}/status`, { method: "PATCH", json: { status } }),

  importProducts: (buffer, filename, dryRun) =>
    request(`/api/admin/import${qs({ filename, dryRun: dryRun ? 1 : undefined })}`, { method: "POST", raw: buffer }),

  storefront: () => request("/api/admin/storefront"),
  saveStorefront: (cfg) => request("/api/admin/storefront", { method: "PUT", json: cfg }),
  importStorefront: (buffer, filename) => request(`/api/admin/storefront/import${qs({ filename })}`, { method: "POST", raw: buffer }),

  /* ---- settings ---- */
  adminAuth: () => request("/api/admin/auth"),
  saveAdminAuth: (cfg) => request("/api/admin/auth", { method: "PUT", json: cfg }),
  users: () => request("/api/admin/users"),
  createUser: (u) => request("/api/admin/users", { method: "POST", json: u }),
  updateUser: (id, patch) => request(`/api/admin/users/${enc(id)}`, { method: "PATCH", json: patch }),
  tenant: () => request("/api/admin/tenant"),
  saveTenant: (t) => request("/api/admin/tenant", { method: "PUT", json: t }),

  /* ---- admin AI ---- */
  assistant: (body, signal) => request(ASSISTANT_PATH, { method: "POST", json: body, signal }),
};

/* ---- ads, sponsored products, public catalogue helpers (pickers/preview) ---- */
const publicGet = async (path, signal) => {
  const res = await fetch(`${API_BASE}${path}`, { headers: { Accept: "application/json" }, signal, credentials: "omit" });
  if (!res.ok) {
    logFailure("GET", path, res.status);
    throw new ApiError(res.status, "error", httpMessage(res.status));
  }
  return res.json();
};

Object.assign(api, {
  ads: () => request("/api/admin/ads"),
  saveAds: (cfg) => request("/api/admin/ads", { method: "PUT", json: cfg }),
  adCreatives: () => request("/api/admin/ads/creatives"),
  createCreative: (c) => request("/api/admin/ads/creatives", { method: "POST", json: c }),
  updateCreative: (id, c) => request(`/api/admin/ads/creatives/${enc(id)}`, { method: "PUT", json: c }),
  deleteCreative: (id) => request(`/api/admin/ads/creatives/${enc(id)}`, { method: "DELETE" }),
  adStats: () => request("/api/admin/ads/stats"),
  setSponsored: (id, sponsored) => request(`/api/admin/products/${enc(id)}/sponsored`, { method: "PATCH", json: { sponsored } }),

  categoriesTop: (signal) => publicGet("/api/categories?depth=1", signal),
  categorySearch: (q, signal) => publicGet(`/api/categories/search${qs({ q, limit: 12 })}`, signal),
  collections: (signal) => publicGet("/api/collections", signal),
  sampleProducts: (signal) => publicGet("/api/products?limit=1", signal),
});

/* ---- v4/v5: own payment provider, Telegram, relay, webhooks, MCP keys ---- */
Object.assign(api, {
  paymentsProvider: () => request("/api/admin/payments/provider"),
  /** Secrets are write-only: only sent when the owner typed a new value. Never read back. */
  savePaymentsProvider: (body) => request("/api/admin/payments/provider", { method: "PUT", json: body }),
  /** Asks the server to try the saved keys. Servers without this endpoint answer 404 (see components/payments/keyCheck.js). */
  testPaymentKeys: () => request("/api/admin/payments/provider/test", { method: "POST", json: {} }),
  /** The shop's own public checkout, used to try saved keys exactly as a buyer would. */
  checkoutProducts: () => request("/api/products?limit=24", { auth: false }),
  checkoutOwnPayment: (body) => request("/api/orders/own-payment", { method: "POST", json: body, auth: false, quiet429: true }),

  telegram: () => request("/api/admin/integrations/telegram"),
  telegramLink: () => request("/api/admin/integrations/telegram/link", { method: "POST" }),
  telegramPrefs: (prefs) => request("/api/admin/integrations/telegram/prefs", { method: "PUT", json: prefs }),
  telegramTest: () => request("/api/admin/integrations/telegram/test", { method: "POST" }),
  telegramDisconnect: () => request("/api/admin/integrations/telegram", { method: "DELETE" }),

  relay: () => request("/api/admin/integrations/relay"),
  saveRelay: (body) => request("/api/admin/integrations/relay", { method: "PUT", json: body }),
  rotateRelayKey: () => request("/api/admin/integrations/relay/key", { method: "POST" }),

  webhooks: () => request("/api/admin/integrations/webhooks"),
  createWebhook: (body) => request("/api/admin/integrations/webhooks", { method: "POST", json: body }),
  deleteWebhook: (id) => request(`/api/admin/integrations/webhooks/${enc(id)}`, { method: "DELETE" }),

  mcpKeys: () => request("/api/admin/mcp/keys"),
  createMcpKey: (body) => request("/api/admin/mcp/keys", { method: "POST", json: body }),
  deleteMcpKey: (id) => request(`/api/admin/mcp/keys/${enc(id)}`, { method: "DELETE" }),
});
