import { useEffect, useState } from "react";

/** true once (or while, when `once` is false) the element is within `rootMargin` of the viewport. */
export default function useInView(ref, { rootMargin = "300px 0px", once = true, disabled = false } = {}) {
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const el = ref.current;
    if (disabled || !el) return undefined;
    if (typeof IntersectionObserver === "undefined") { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setSeen(true); if (once) io.disconnect(); }
      else if (!once) setSeen(false);
    }, { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin, once, disabled]);
  return seen;
}
