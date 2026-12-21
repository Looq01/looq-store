import { useEffect, useRef, useState } from "react";
import { ImageSquare } from "@phosphor-icons/react";
import { Img } from "@looq-store/core/ui";
import Lightbox from "./Lightbox";

/** Mobile: full-bleed swipeable gallery (native scroll-snap) with dots and a 1/N counter. Tap opens the viewer. */
function SwipeGallery({ images, title, onOpen, focusImage }) {
  const ref = useRef(null);
  const [i, setI] = useState(0);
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

  return (
    <div className="relative bg-tile" role="region" aria-roledescription="carousel" aria-label={`${title} photos`}>
      <ul ref={ref} className="ls-swipe flex overflow-x-auto overflow-y-hidden">
        {(n ? images : [""]).map((src, k) => (
          <li key={`${src}-${k}`} className="relative aspect-[4/5] max-h-[78dvh] w-full shrink-0" aria-roledescription="slide" aria-label={`${k + 1} of ${Math.max(n, 1)}`}>
            <button type="button" onClick={() => onOpen(k)} aria-label={`Open photo ${k + 1} full screen`} className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink">
              {src ? <Img src={src} alt={`${title} – photo ${k + 1}`} ratio={null} priority={k === 0} sizes="100vw" /> : <span className="grid h-full w-full place-items-center text-ink-muted"><ImageSquare size={40} weight="light" aria-hidden="true" /></span>}
            </button>
          </li>
        ))}
      </ul>
      {n > 1 && (
        <>
          <span className="pointer-events-none absolute right-3 top-3 rounded-pill bg-black/55 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur" aria-hidden="true">{i + 1}/{n}</span>
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-hidden="true">
            {images.map((_, k) => <span key={k} className={`h-1.5 rounded-pill bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.15)] transition-all ${k === i ? "w-5 opacity-100" : "w-1.5 opacity-60"}`} />)}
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
            <Img src={src} alt={`${title} – photo ${k + 1}`} ratio="3/4" priority={k < 2} sizes="(min-width:1024px) 30vw, 100vw" imgClassName="transition-transform duration-500 ease-ls-out group-hover:scale-[1.03]" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Both layouts + the shared lightbox. `mobile` / `desktop` pick which to render (CSS shows the right one). */
export default function ProductImages({ images, title, focusImage, part }) {
  const [open, setOpen] = useState(null);
  const list = images || [];
  return (
    <>
      {part === "mobile" ? <SwipeGallery images={list} title={title} focusImage={focusImage} onOpen={setOpen} /> : <ImageGrid images={list} title={title} onOpen={setOpen} />}
      {open !== null && <Lightbox images={list} index={open} onIndex={setOpen} onClose={() => setOpen(null)} title={title} />}
    </>
  );
}
