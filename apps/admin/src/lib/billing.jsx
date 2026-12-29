// Hosted-plan billing in the admin: one shared status (so the gate, the banner and the settings page agree). Paying is a plain link to
// the server's one-time "pay again" page (card, UPI or QR; no recurring mandate to fail); automatic renewal is a separate, optional link.
// The server decides everything, including who gets the links; this only shows it.
import { useEffect, useSyncExternalStore } from "react";
import { api } from "./api";

let state = { status: "idle", data: null, error: null };
const listeners = new Set();
const set = (next) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
let inflight = null;

export function loadBilling() {
  if (inflight) return inflight;
  set({ status: state.data ? "refreshing" : "loading", error: null });
  inflight = api.billing()
    .then((data) => { set({ status: "ready", data }); return data; })
    .catch((error) => { set({ status: "error", error }); return null; })
    .finally(() => { inflight = null; });
  return inflight;
}
export const setBilling = (data) => set({ status: "ready", data, error: null });

/** The shop's plan. `blocking` is true when the shop can't sell until the owner starts (or restarts) the plan. */
export function useBilling() {
  const s = useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => state);
  useEffect(() => { if (s.status === "idle") loadBilling(); }, [s.status]);
  const d = s.data;
  return { ...s, billing: d, blocking: !!d?.enabled && !d.canSell, reload: loadBilling };
}

export const rupees = (minor) => `₹${Math.round(Number(minor || 0) / 100).toLocaleString("en-IN")}`;
export const daysLeft = (ts) => (ts ? Math.max(0, Math.ceil((ts * 1000 - Date.now()) / 86400000)) : 0);
export const dateOf = (ts) => (ts ? new Date(ts * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

/** "23 January 2026": long form for sentences a non-technical owner reads ("Your shop is paid until ..."). */
export const longDateOf = (ts) => (ts ? new Date(ts * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");
/** The date the money paid so far runs out: the one-time paid month, or the current month of an automatic renewal. */
export const paidThrough = (b) => Math.max(b?.paidUntil || 0, b?.currentEnd || 0) || null;
/** Opens a server payment page (pay again / set up automatic renewal) in this tab; it links back to the admin when done. */
export const goTo = (url) => { if (url) window.location.assign(url); };

/**
 * Owner came back from the payment page, or paid in another tab: ask the server again when this tab is shown, so a plan that just
 * got paid opens the shop without a manual refresh. Safe to call from any screen that shows the plan.
 */
export function useRefreshOnReturn() {
  useEffect(() => {
    const onShow = () => { if (document.visibilityState === "visible") loadBilling(); };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("pageshow", onShow);
    return () => { document.removeEventListener("visibilitychange", onShow); window.removeEventListener("pageshow", onShow); };
  }, []);
}
