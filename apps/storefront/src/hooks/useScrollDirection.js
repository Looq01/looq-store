import { useEffect, useState } from "react";

/** { hidden, scrolled }: hidden when scrolling down past the threshold, shown on any upward scroll. */
export default function useScrollDirection({ threshold = 90 } = {}) {
  const [state, setState] = useState({ hidden: false, scrolled: false });
  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const update = () => {
      const y = window.scrollY;
      const dy = y - last;
      setState((s) => {
        const scrolled = y > 4;
        let hidden = s.hidden;
        if (y < threshold) hidden = false;
        else if (dy > 6) hidden = true;
        else if (dy < -6) hidden = false;
        return hidden === s.hidden && scrolled === s.scrolled ? s : { hidden, scrolled };
      });
      if (Math.abs(dy) > 6) last = y;
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);
  return state;
}
