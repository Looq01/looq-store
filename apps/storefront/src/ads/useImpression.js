import { useEffect, useRef } from "react";

/** Calls `fire()` once when ≥50% of the element has been visible for 1 second (IAB-style viewable impression). */
export default function useImpression(ref, enabled, fire) {
  const fired = useRef(false);
  const fireRef = useRef(fire);
  fireRef.current = fire;
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || fired.current) return undefined;
    if (typeof IntersectionObserver === "undefined") return undefined;
    let timer;
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(timer);
      if (e.isIntersecting && e.intersectionRatio >= 0.5 && !fired.current) {
        timer = setTimeout(() => { if (!fired.current) { fired.current = true; fireRef.current(); io.disconnect(); } }, 1000);
      }
    }, { threshold: [0, 0.5, 1] });
    io.observe(el);
    return () => { clearTimeout(timer); io.disconnect(); };
  }, [ref, enabled]);
}
