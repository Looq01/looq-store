// Hosted-plan billing in the admin: one shared status (so the gate, the banner and the settings page agree), and the
// Razorpay checkout for paying the first month (card or UPI AutoPay). The server decides everything; this only shows it.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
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

let razorpayLoad = null;
/** Loads checkout.js once. On failure the tag is removed and the promise reset so the next attempt starts clean. */
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (razorpayLoad) return razorpayLoad;
  razorpayLoad = new Promise((resolve, reject) => {
    const el = document.createElement("script");
    const fail = () => { el.remove(); razorpayLoad = null; reject(new Error("razorpay")); };
    el.src = "https://checkout.razorpay.com/v1/checkout.js";
    el.async = true;
    el.onload = () => (window.Razorpay ? resolve(window.Razorpay) : fail());
    el.onerror = fail;
    document.head.appendChild(el);
  });
  return razorpayLoad;
}

const PAID_STATES = ["active", "trial"];
let polling = null;
/** After a payment the server may need a moment to hear from Razorpay: ask every 3 s (up to ~60 s) until the plan shows as running. */
function waitForPlan() {
  if (polling) return polling;
  polling = (async () => {
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const d = await loadBilling();
      if (d && PAID_STATES.includes(d.state)) return true;
    }
    return false;
  })().finally(() => { polling = null; });
  return polling;
}

/**
 * Starts the plan: the server creates (or hands back) the shop's one subscription, Razorpay's window collects the card or
 * UPI mandate, and the server checks the signature before anything turns on. Safe to press twice: the server returns the
 * same subscription.
 */
export function useStartPlan({ storeName, email } = {}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const start = useCallback(async () => {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const sub = await api.billingSubscribe();
      const Razorpay = await loadRazorpay();
      await new Promise((resolve) => {
        const rz = new Razorpay({
          key: sub.keyId,
          subscription_id: sub.subscriptionId,
          name: "looq store",
          description: `Hosted plan: ${rupees(sub.priceMinor)} a month, renews monthly`,
          prefill: email ? { email } : undefined,
          notes: storeName ? { shop: storeName } : undefined,
          theme: { color: "#111111" },
          handler: async (proof) => {
            try {
              setBilling(await api.billingVerify({ razorpay_payment_id: proof?.razorpay_payment_id, razorpay_subscription_id: proof?.razorpay_subscription_id, razorpay_signature: proof?.razorpay_signature }));
              if (alive.current) setError("");
            } catch (e) {
              // a 400 means the proof didn't check out; anything else: the payment may be fine, the server will catch up from Razorpay
              if (e?.status === 400) { if (alive.current) setError(e.message || "We couldn't confirm this payment."); }
              else {
                if (alive.current) setError("Payment received. Confirming it can take a minute: this page updates by itself.");
                waitForPlan().then((ok) => { if (ok && alive.current) setError(""); });
              }
            }
            resolve();
          },
          modal: { ondismiss: () => resolve(), confirm_close: true },
        });
        rz.on?.("payment.failed", (r) => { setError(r?.error?.description ? `Payment failed: ${r.error.description}` : "The payment didn't go through. Try again or use another card."); });
        rz.open();
      });
    } catch (e) {
      setError(e?.message === "razorpay" ? "We couldn't load the payment window. Check your connection and try again." : e?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }, [busy, storeName, email]);
  return { start, busy, error };
}
