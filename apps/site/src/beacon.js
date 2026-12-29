// Counts visits and call-to-action clicks for the looqstore.com owner dashboard. First party, no cookies, nothing stored
// on this device, never in the way: every send is fire-and-forget. Put data-cta="some-id" on anything worth counting.
import { API_URL } from "./lib";

function send(k, c) {
  try {
    // no-cors + a plain string body: no preflight; credentials omitted: no cookie goes with it
    fetch(`${API_URL}/api/platform/event`, {
      method: "POST", mode: "no-cors", credentials: "omit", keepalive: true,
      body: JSON.stringify({ k, c, p: window.location.pathname, r: document.referrer.split("/")[2], w: navigator.webdriver ? 1 : undefined }),
    }).catch(() => {});
  } catch { /* never break the page over a count */ }
}

export function startBeacon() {
  if (import.meta.env.DEV && !import.meta.env.VITE_API_URL) return; // local development must not add to the real numbers
  send("view");
  // "engage" = a person is probably there: they touched the page, or kept it open and visible for 10 seconds
  const signals = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"];
  let timer = 0;
  const engaged = () => {
    signals.forEach((n) => window.removeEventListener(n, engaged, true));
    window.clearTimeout(timer);
    send("engage");
  };
  signals.forEach((n) => window.addEventListener(n, engaged, { capture: true, passive: true }));
  timer = window.setTimeout(() => { if (document.visibilityState === "visible") engaged(); }, 10_000);
  // capture phase: runs even when the link's own handler opens an overlay instead of navigating
  const click = (e) => {
    const el = e.button < 2 && e.target instanceof Element && e.target.closest("[data-cta]");
    if (el) send("cta", el.getAttribute("data-cta"));
  };
  window.addEventListener("click", click, true);
  window.addEventListener("auxclick", click, true); // middle click: opened in a new tab
}
