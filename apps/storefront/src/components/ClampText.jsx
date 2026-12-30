import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

/**
 * Long text clamped to `lines` with an accessible More/Less toggle.
 * The button only appears when the text really overflows (measured with scrollHeight, re-measured on resize / font load).
 */
export default function ClampText({ children, lines = 3, as: Tag = "div", className = "", buttonClassName = "", moreLabel = "More", lessLabel = "Less" }) {
  const ref = useRef(null);
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el || expanded) return;
    setOverflowing(el.scrollHeight - el.clientHeight > 1);
  }, [expanded]);

  useLayoutEffect(measure, [measure, children, lines]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let ro;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }
    document.fonts?.ready?.then(measure).catch(() => {});
    return () => ro?.disconnect();
  }, [measure]);

  const style = expanded ? undefined : { display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", overflow: "hidden" };
  return (
    <div>
      <Tag ref={ref} id={id} style={style} className={`break-words ${className}`}>{children}</Tag>
      {(overflowing || expanded) && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((e) => !e)}
          className={`ls-tap mt-1 min-w-11 rounded-[4px] text-left text-label font-semibold text-ink underline underline-offset-2 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 ${buttonClassName}`}
        >
          {expanded ? lessLabel : moreLabel}
        </button>
      )}
    </div>
  );
}
