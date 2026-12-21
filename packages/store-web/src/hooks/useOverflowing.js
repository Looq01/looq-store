import { useEffect, useState } from "react";

/** true while the element's content is taller than its box (so it needs its own scroll). */
export default function useOverflowing(ref, dep) {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const check = () => setOver(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(check) : null;
    ro?.observe(el);
    const mo = typeof MutationObserver !== "undefined" ? new MutationObserver(check) : null;
    mo?.observe(el, { childList: true, subtree: true });
    window.addEventListener("resize", check);
    return () => { ro?.disconnect(); mo?.disconnect(); window.removeEventListener("resize", check); };
  }, [ref, dep]);
  return over;
}
