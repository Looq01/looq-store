import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretLeft, CaretRight, X } from "@phosphor-icons/react";
import StoreImg from "./StoreImg";

const SWIPE = 70;
const FOCUSABLE = 'button:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])';

/** Fullscreen photo viewer: arrows, ←/→/Esc, thumbnails, swipe, click-to-zoom. Render it only while open. */
export default function Lightbox({ images, index, onIndex, onClose, title = "Product" }) {
  const reduced = useReducedMotion();
  const list = images?.length ? images : [""];
  const n = list.length;
  const [dir, setDir] = useState(0);
  const [zoom, setZoom] = useState(null); // null | "x% y%"
  const panel = useRef(null);
  const closeBtn = useRef(null);
  const thumbs = useRef(null);
  const dragged = useRef(false);

  const go = useCallback((to) => {
    if (n < 2) return;
    const next = (to + n) % n;
    setDir(to > index ? 1 : -1);
    setZoom(null);
    onIndex(next);
  }, [n, index, onIndex]);

  useEffect(() => {
    const prevFocus = document.activeElement;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    closeBtn.current?.focus();
    return () => {
      document.documentElement.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
      else if (e.key === "Tab" && panel.current) {
        const nodes = [...panel.current.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null);
        if (!nodes.length) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [go, index, onClose]);

  useEffect(() => {
    thumbs.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "center", behavior: reduced ? "auto" : "smooth" });
  }, [index, reduced]);

  const slide = {
    enter: (d) => ({ opacity: 0, x: reduced ? 0 : d >= 0 ? 60 : -60 }),
    center: { opacity: 1, x: 0 },
    exit: (d) => ({ opacity: 0, x: reduced ? 0 : d >= 0 ? -60 : 60 }),
  };

  return createPortal(
    <div ref={panel} role="dialog" aria-modal="true" aria-label={`${title} photos`} className="fixed inset-0 z-[10030] flex flex-col bg-black/95 font-inter text-white">
      <div className="flex shrink-0 items-center justify-between px-4 py-3 md:px-6">
        <p className="text-label text-white/80" aria-live="polite">{index + 1} / {n}</p>
        <button ref={closeBtn} type="button" onClick={onClose} aria-label="Close photo viewer" className="grid h-11 w-11 place-items-center rounded-pill bg-white/10 transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <X size={22} aria-hidden="true" />
        </button>
      </div>

      <div className="relative min-h-0 flex-1" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={index}
            custom={dir}
            variants={slide}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            drag={n > 1 && !zoom && !reduced ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.3}
            onDragStart={() => { dragged.current = true; }}
            onDragEnd={(_, info) => {
              setTimeout(() => { dragged.current = false; }, 0);
              if (info.offset.x < -SWIPE || info.velocity.x < -500) go(index + 1);
              else if (info.offset.x > SWIPE || info.velocity.x > 500) go(index - 1);
            }}
            className="absolute inset-0 touch-pan-y px-2 md:px-20"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
          >
            <button
              type="button"
              aria-label={zoom ? "Zoom out" : "Zoom in"}
              onClick={(e) => {
                if (dragged.current) return;
                if (zoom) { setZoom(null); return; }
                const r = e.currentTarget.getBoundingClientRect();
                setZoom(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
              }}
              className={`block h-full w-full overflow-hidden focus-visible:outline-none ${zoom ? "cursor-zoom-out" : "cursor-zoom-in"}`}
            >
              <span className="block h-full w-full transition-transform duration-300 ease-out" style={{ transform: zoom ? "scale(2.2)" : "none", transformOrigin: zoom || "50% 50%" }}>
                <StoreImg src={list[index]} alt={`${title} – photo ${index + 1} of ${n}`} ratio={null} fit="contain" maxWidth={1600} sizes="100vw" priority className="!bg-transparent" imgClassName="pointer-events-none select-none" />
              </span>
            </button>
          </motion.div>
        </AnimatePresence>

        {n > 1 && (
          <>
            <button type="button" onClick={() => go(index - 1)} aria-label="Previous photo" className="absolute left-3 top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-pill bg-white/10 transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white md:grid">
              <CaretLeft size={24} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => go(index + 1)} aria-label="Next photo" className="absolute right-3 top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-pill bg-white/10 transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white md:grid">
              <CaretRight size={24} aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {n > 1 && (
        <ul ref={thumbs} aria-label="Photo thumbnails" className="no-scrollbar flex shrink-0 justify-start gap-2 overflow-x-auto px-4 py-3 md:justify-center md:px-6">
          {list.map((src, i) => (
            <li key={`${src}-${i}`} className="w-14 shrink-0 md:w-16">
              <button
                type="button"
                onClick={() => go(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === index}
                className={`block w-full overflow-hidden rounded-tile border-2 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${i === index ? "border-white" : "border-transparent opacity-60 hover:opacity-100"}`}
              >
                <StoreImg src={src} alt="" ratio="3/4" maxWidth={64} sizes="64px" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>,
    document.body
  );
}
