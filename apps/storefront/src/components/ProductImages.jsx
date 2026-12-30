import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretLeft, CaretRight, ImageSquare } from "@phosphor-icons/react";
import StoreImg from "./StoreImg";
import Lightbox from "./Lightbox";
import { isUploadedImage } from "../lib/image";

const HINT_KEY = "looq.swipeHint.v1";
const HINT_MAX = 3; // the nudge plays on the first few product views, then stays quiet

/** Mobile/tablet: full-bleed swipeable gallery (native scroll-snap) with dots, 1/N counter and arrows (md+). Tap opens the viewer. */
function SwipeGallery({ images, title, onOpen, focusImage }) {
  const ref = useRef(null);
  const uid = useId();
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  const [hint, setHint] = useState(false);
  const n = images.length;

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setI(Math.max(0, Math.min(n - 1, Math.round(el.scrollLeft / Math.max(1, el.clientWidth))))));
    };
    el.addEventListener("scroll", on, { passive: true });
    return () => { el.removeEventListener("scroll", on); cancelAnimationFrame(raf); };
  }, [n]);

  useEffect(() => {
    const idx = focusImage ? images.indexOf(focusImage) : -1;
    const el = ref.current;
    if (idx >= 0 && el) el.scrollTo({ left: idx * el.clientWidth, behavior: "smooth" });
  }, [focusImage]); // eslint-disable-line react-hooks/exhaustive-deps

  // "you can swipe": a short nudge of the strip towards the next photo (paused snapping, hand-driven so it can't fight the browser)
  useEffect(() => {
    const el = ref.current;
    if (!el || n < 2 || reduced) return undefined;
    let seen = 0;
    try { seen = Number(window.localStorage.getItem(HINT_KEY) || 0); } catch { /* ignore */ }
    if (seen >= HINT_MAX) return undefined;
    let raf = 0;
    let cancelled = false;
    const end = () => { cancelled = true; cancelAnimationFrame(raf); clearTimeout(t); el.classList.remove("ls-swipe--nudge"); setHint(false); el.removeEventListener("pointerdown", end); el.removeEventListener("touchstart", end); };
    const t = setTimeout(() => {
      if (cancelled || el.scrollLeft > 4) return;
      try { window.localStorage.setItem(HINT_KEY, String(seen + 1)); } catch { /* ignore */ }
      setHint(true);
      el.classList.add("ls-swipe--nudge");
      const dist = Math.min(64, el.clientWidth * 0.16);
      const dur = 1000;
      const t0 = performance.now();
      const step = (now) => {
        if (cancelled) return;
        const k = Math.min(1, (now - t0) / dur);
        el.scrollLeft = dist * Math.sin(k * Math.PI) ** 1.2;
        if (k < 1) raf = requestAnimationFrame(step);
        else { el.scrollLeft = 0; end(); }
      };
      raf = requestAnimationFrame(step);
    }, 900);
    el.addEventListener("pointerdown", end, { once: true });
    el.addEventListener("touchstart", end, { once: true, passive: true });
    return end;
  }, [n, reduced]);

  const go = useCallback((to) => {
    const el = ref.current;
    if (el) el.scrollTo({ left: Math.max(0, Math.min(n - 1, to)) * el.clientWidth, behavior: reduced ? "auto" : "smooth" });
  }, [n, reduced]);

  return (
    <div className="relative bg-tile" role="region" aria-roledescription="carousel" aria-label={`${title} photos`}>
      <ul ref={ref} className="ls-swipe flex overflow-x-auto overflow-y-hidden" style={{ scrollBehavior: "auto" }}>
        {(n ? images : [""]).map((src, k) => (
          <li key={`${src}-${k}`} className="relative aspect-[4/5] max-h-[78dvh] w-full shrink-0" aria-roledescription="slide" aria-label={`${k + 1} of ${Math.max(n, 1)}`}>
            <button type="button" onClick={() => onOpen(k)} aria-label={`Open photo ${k + 1} full screen`} className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink">
              {src ? <StoreImg src={src} alt={`${title} – photo ${k + 1}`} ratio={null} priority={k === 0} maxWidth={1100} sizes="100vw" /> : <span className="grid h-full w-full place-items-center text-ink-muted"><ImageSquare size={40} weight="light" aria-hidden="true" /></span>}
            </button>
          </li>
        ))}
      </ul>
      {n > 1 && (
        <>
          <span className="pointer-events-none absolute right-3 top-3 rounded-pill bg-black/55 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur" aria-hidden="true">{i + 1}/{n}</span>
          {i > 0 && <button type="button" onClick={() => go(i - 1)} aria-label="Previous photo" className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-pill bg-white/85 text-black shadow-float hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black md:grid"><CaretLeft size={20} weight="bold" aria-hidden="true" /></button>}
          {i < n - 1 && <button type="button" onClick={() => go(i + 1)} aria-label="Next photo" className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-pill bg-white/85 text-black shadow-float hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black md:grid"><CaretRight size={20} weight="bold" aria-hidden="true" /></button>}
          <AnimatePresence>
            {hint && (
              <motion.span key="hint" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="pointer-events-none absolute bottom-9 left-1/2 -translate-x-1/2 rounded-pill bg-black/60 px-3 py-1 text-[12px] font-semibold text-white backdrop-blur" aria-hidden="true">
                Swipe →
              </motion.span>
            )}
          </AnimatePresence>
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-hidden="true">
            {images.map((_, k) => (
              <span key={k} className="relative h-1.5 w-1.5 rounded-pill bg-white/60 shadow-[0_0_0_1px_rgba(0,0,0,0.15)]">
                {k === i && <motion.span layoutId={`dot-${uid}`} className="absolute -inset-x-1.5 inset-y-0 rounded-pill bg-white" transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 36 }} />}
                {hint && k === i + 1 && <motion.span className="absolute inset-0 rounded-pill bg-white" animate={{ scale: [1, 1.9, 1], opacity: [0.6, 1, 0.6] }} transition={{ duration: 0.9, repeat: 1 }} />}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** Desktop: every photo in a 2-column grid; click opens the viewer. */
function ImageGrid({ images, title, onOpen }) {
  const list = images.length ? images : [""];
  return (
    <ul className="grid grid-cols-2 gap-3 xl:gap-4" aria-label={`${title} photos`}>
      {list.map((src, k) => (
        <li key={`${src}-${k}`}>
          <button type="button" onClick={() => src && onOpen(k)} disabled={!src} aria-label={`Open photo ${k + 1} full screen`} className="group block w-full cursor-zoom-in overflow-hidden rounded-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
            <StoreImg src={src} alt={`${title} – photo ${k + 1}`} ratio="3/4" priority={k < 2} maxWidth={760} sizes="(min-width:1600px) 560px, (min-width:1024px) 30vw, 100vw" imgClassName="transition-transform duration-500 ease-ls-out group-hover:scale-[1.03]" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Both layouts + the shared lightbox. `mobile` / `desktop` pick which to render (CSS shows the right one). */
export default function ProductImages({ images, title, focusImage, part }) {
  const [open, setOpen] = useState(null);
  const all = images || [];
  // The grid shows every photo at once, so the one the seller added for the chosen colour moves to the front.
  const lead = part !== "mobile" && isUploadedImage(focusImage) && all.includes(focusImage);
  const list = lead ? [focusImage, ...all.filter((src) => src !== focusImage)] : all;
  return (
    <>
      {part === "mobile" ? <SwipeGallery images={list} title={title} focusImage={focusImage} onOpen={setOpen} /> : <ImageGrid images={list} title={title} onOpen={setOpen} />}
      {open !== null && <Lightbox images={list} index={open} onIndex={setOpen} onClose={() => setOpen(null)} title={title} />}
    </>
  );
}
