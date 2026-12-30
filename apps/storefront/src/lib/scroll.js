/** Scroll position per history entry (sessionStorage), restored on back/forward. */
const PREFIX = "looq.scroll:";
/** One position per history entry AND page: every fresh load calls its first entry "default", so the key alone mixes pages up. */
export const scrollKey = ({ key, pathname, search }) => `${key}:${pathname}${search}`;
export const readScroll = (key) => {
  try { return JSON.parse(window.sessionStorage.getItem(PREFIX + key) || "null"); } catch { return null; }
};
export const saveScroll = (key, patch) => {
  try {
    const cur = readScroll(key) || {};
    window.sessionStorage.setItem(PREFIX + key, JSON.stringify({ ...cur, ...patch }));
  } catch { /* private mode / quota */ }
};

// A new visit (link, typed address) starts at the top, even on a page seen before in this tab. Reload and back/forward keep their place.
try {
  if (window.performance.getEntriesByType("navigation")[0]?.type === "navigate") {
    const { pathname, search } = window.location;
    window.sessionStorage.removeItem(PREFIX + scrollKey({ key: "default", pathname, search }));
  }
} catch { /* private mode */ }

/**
 * Keep trying (document may still be growing) until the page reaches `y`, or the shopper scrolls by hand. Returns a cancel fn.
 * Done only once the position and page height have held still for `quietMs`: the page on its way out can satisfy the target
 * first, and ad slots and late content above the fold still change the height afterwards.
 */
export function restoreScroll(y, { quietMs = 600, giveUpMs = 3000 } = {}) {
  const start = performance.now();
  let since = start;
  let height = 0;
  let raf = 0;
  let stopped = false;
  const stop = () => { stopped = true; cancelAnimationFrame(raf); ["wheel", "touchstart", "keydown", "mousedown"].forEach((e) => window.removeEventListener(e, stop)); };
  ["wheel", "touchstart", "keydown", "mousedown"].forEach((e) => window.addEventListener(e, stop, { passive: true, once: true }));
  const step = () => {
    if (stopped) return;
    const now = performance.now();
    const h = document.documentElement.scrollHeight;
    const moved = h !== height || Math.abs(window.scrollY - y) >= 3;
    height = h;
    if (moved) since = now;
    // "instant": the stylesheet scrolls smoothly, and restarting that animation every frame stops short of `y`
    if (h - window.innerHeight >= y - 2 || now - start > giveUpMs / 2) window.scrollTo({ top: y, behavior: "instant" });
    if (now - since >= quietMs || now - start >= giveUpMs) { stop(); return; }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return stop;
}
