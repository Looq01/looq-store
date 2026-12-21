/** Consent storage + Google Consent Mode helpers (no React). Choice lives in localStorage `looq.consent.v1`. */
export const CONSENT_KEY = "looq.consent.v1";

export function readConsent() {
  try {
    const v = JSON.parse(window.localStorage.getItem(CONSENT_KEY) || "null");
    return v && typeof v.ads === "boolean" ? { ads: v.ads, ts: v.ts || 0 } : null;
  } catch { return null; }
}
export function writeConsent(ads) {
  const v = { v: 1, ads: !!ads, ts: Date.now() };
  try { window.localStorage.setItem(CONSENT_KEY, JSON.stringify(v)); } catch { /* private mode: keep in memory */ }
  return { ads: v.ads, ts: v.ts };
}

/** Define `gtag` (no script involved) and push the denied-by-default consent state. Safe to call many times. */
export function ensureGoogleConsentDefault() {
  if (typeof window === "undefined" || window.__looqConsentDefault) return;
  window.__looqConsentDefault = true;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") window.gtag = function gtag() { window.dataLayer.push(arguments); }; // eslint-disable-line prefer-rest-params
  window.gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" });
}
export function updateGoogleConsent(granted) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  const v = granted ? "granted" : "denied";
  window.gtag("consent", "update", { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v });
}

/** Load a script once (resolves when loaded, rejects on error/blocked). */
const scripts = new Map();
export function loadScriptOnce(src, attrs = {}) {
  if (scripts.has(src)) return scripts.get(src);
  const p = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
    s.onload = () => resolve();
    s.onerror = () => { scripts.delete(src); s.remove(); reject(new Error("blocked")); };
    document.head.appendChild(s);
  });
  scripts.set(src, p);
  return p;
}
