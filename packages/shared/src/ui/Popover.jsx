import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const GAP = 6;
const MARGIN = 8;

/**
 * Portal popover anchored under `anchorRef`, flips up when there's no room, clamps to the viewport.
 * Closes on outside pointer-down (the anchor itself is ignored so its own toggle works) and on Esc.
 */
export default function Popover({
  open,
  onClose,
  anchorRef,
  matchWidth = false,
  align = "start",
  maxHeight = 288,
  className = "",
  children,
  ...rest
}) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);

  const place = useCallback(() => {
    const a = anchorRef?.current;
    const el = ref.current;
    if (!a || !el) return;
    const r = a.getBoundingClientRect();
    const h = el.offsetHeight;
    const w = el.offsetWidth;
    const below = window.innerHeight - r.bottom - MARGIN;
    const above = r.top - MARGIN;
    const up = h + GAP > below && above > below;
    const room = Math.max(120, (up ? above : below) - GAP);
    let left = align === "end" ? r.right - w : r.left;
    left = Math.max(MARGIN, Math.min(left, window.innerWidth - w - MARGIN));
    setPos({
      left,
      top: up ? Math.max(MARGIN, r.top - GAP - Math.min(h, room)) : r.bottom + GAP,
      width: matchWidth ? r.width : undefined,
      maxHeight: Math.min(maxHeight, room),
    });
  }, [anchorRef, align, matchWidth, maxHeight]);

  useLayoutEffect(() => {
    if (!open) { setPos(null); return undefined; }
    place();
    const onScroll = (e) => { if (!ref.current?.contains(e.target)) place(); };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    const ro = typeof ResizeObserver !== "undefined" && ref.current ? new ResizeObserver(place) : null;
    ro?.observe(ref.current);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
      ro?.disconnect();
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => {
      if (ref.current?.contains(e.target) || anchorRef?.current?.contains(e.target)) return;
      onClose?.();
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open, onClose, anchorRef]);

  if (!open) return null;
  return createPortal(
    <div
      ref={ref}
      style={{
        position: "fixed",
        zIndex: 10010,
        top: pos?.top ?? 0,
        left: pos?.left ?? 0,
        width: pos?.width,
        maxHeight: pos?.maxHeight,
        visibility: pos ? "visible" : "hidden",
      }}
      className={`ls-pop overflow-y-auto rounded-card border border-border bg-surface font-inter text-ink shadow-float ${className}`}
      {...rest}
    >
      {children}
    </div>,
    document.body
  );
}

/** true below 640px */
export function useIsMobile(query = "(max-width: 639px)") {
  const [m, setM] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return m;
}
