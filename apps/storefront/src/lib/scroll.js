/** Scroll position per history entry (sessionStorage), restored on back/forward. */
const PREFIX = "looq.scroll:";
export const readScroll = (key) => {
  try { return JSON.parse(window.sessionStorage.getItem(PREFIX + key) || "null"); } catch { return null; }
};
export const saveScroll = (key, patch) => {
  try {
    const cur = readScroll(key) || {};
    window.sessionStorage.setItem(PREFIX + key, JSON.stringify({ ...cur, ...patch }));
  } catch { /* private mode / quota */ }
};

/** Keep trying (document may still be growing) until the page reaches `y`, or the shopper scrolls by hand. Returns a cancel fn. */
export function restoreScroll(y, { frames = 45 } = {}) {
  let n = 0;
  let stable = 0;
  let raf = 0;
  let stopped = false;
  const stop = () => { stopped = true; cancelAnimationFrame(raf); ["wheel", "touchstart", "keydown", "mousedown"].forEach((e) => window.removeEventListener(e, stop)); };
  ["wheel", "touchstart", "keydown", "mousedown"].forEach((e) => window.addEventListener(e, stop, { passive: true, once: true }));
  const step = () => {
    if (stopped) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (max >= y - 2 || n > frames / 2) window.scrollTo(0, y);
    stable = Math.abs(window.scrollY - y) < 3 ? stable + 1 : 0;
    n += 1;
    if (stable >= 3 || n >= frames) { stop(); return; }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return stop;
}
