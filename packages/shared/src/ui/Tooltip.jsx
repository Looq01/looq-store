import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const GAP = 8;
const MARGIN = 8;

/**
 * Tooltip rendered in a portal (document.body) with fixed positioning, so it is never
 * clipped by overflow-hidden ancestors. Shows on hover and keyboard focus; flips
 * top/bottom when out of room and clamps horizontally to the viewport.
 */
export default function Tooltip({ text, children, side = "top", className = "" }) {
  const wrapRef = useRef(null);
  const tipRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);

  const place = useCallback(() => {
    const wrap = wrapRef.current;
    const tip = tipRef.current;
    if (!wrap || !tip) return;
    const r = wrap.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    let placeSide = side === "bottom" ? "bottom" : "top";
    if (placeSide === "top" && r.top - t.height - GAP < MARGIN) placeSide = "bottom";
    else if (placeSide === "bottom" && r.bottom + t.height + GAP > window.innerHeight - MARGIN) placeSide = "top";
    const top = placeSide === "top" ? r.top - t.height - GAP : r.bottom + GAP;
    let left = r.left + r.width / 2 - t.width / 2;
    left = Math.max(MARGIN, Math.min(left, window.innerWidth - t.width - MARGIN));
    setPos({ top, left });
  }, [side]);

  useLayoutEffect(() => {
    if (!open) { setPos(null); return undefined; }
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, place, text]);

  if (!text) return children;
  const show = () => setOpen(true);
  const hide = () => setOpen(false);

  return (
    <span
      ref={wrapRef}
      className={`relative inline-flex ${className}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            ref={tipRef}
            role="tooltip"
            style={{ position: "fixed", top: pos ? pos.top : 0, left: pos ? pos.left : 0, visibility: pos ? "visible" : "hidden" }}
            className="pointer-events-none z-[1000] w-max max-w-[220px] rounded-tile bg-ink px-2.5 py-1.5
              text-center font-inter text-caption text-bg shadow-float"
          >
            {text}
          </span>,
          document.body
        )}
    </span>
  );
}
