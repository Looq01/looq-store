// A tiny open/close store for the overlays on this site (sign-up, shop-owner log in and contact us), so any button can open them
// and one <OverlayHost> (rendered once in App) shows them. No dependencies, no browser APIs at import time.
let state = { kind: null, trigger: null }; // kind: null | "signup" | "login" | "contact"
const listeners = new Set();
const set = (next) => { state = next; listeners.forEach((l) => l()); };
const active = () => (typeof document !== "undefined" ? document.activeElement : null);

/** `trigger` is the element focus returns to when the overlay closes (defaults to whatever has focus now). */
export const openSignup = (trigger) => set({ kind: "signup", trigger: (state.kind ? state.trigger : null) || trigger || active() });
export const openLogin = (trigger) => set({ kind: "login", trigger: (state.kind ? state.trigger : null) || trigger || active() });
export const openContact = (trigger, topic) => set({ kind: "contact", topic: topic || "general", trigger: (state.kind ? state.trigger : null) || trigger || active() });
export const closeOverlay = () => set({ kind: null, trigger: null });

export const subscribe = (cb) => { listeners.add(cb); return () => listeners.delete(cb); };
export const getState = () => state;
const SERVER_STATE = { kind: null, trigger: null };
export const getServerState = () => SERVER_STATE;

const KEY = "looq-store:last-shop";
/** The shop address the owner used last, so Log in can fill it in. Guarded for the server and for blocked storage. */
export function lastShop() {
  try { return (typeof window !== "undefined" && window.localStorage.getItem(KEY)) || ""; } catch { return ""; }
}
export function rememberShop(slug) {
  try { if (typeof window !== "undefined" && slug) window.localStorage.setItem(KEY, slug); } catch { /* storage blocked: fine */ }
}
