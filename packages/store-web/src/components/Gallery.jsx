import { forwardRef, useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { IconButton, Img } from "@looq-store/core/ui";

const SWIPE = 60;

/** Product gallery: swipe (touch), arrows, thumbnails, dots, hover zoom (pointer devices). */
const Gallery = forwardRef(function Gallery({ images, title, focusImage }, ref) {
  const reduced = useReducedMotion();
  const list = images?.length ? images : [""];
  const [[index, dir], setPage] = useState([0, 0]);
  const [origin, setOrigin] = useState("50% 50%");

  const go = useCallback((n) => setPage(([i]) => {
    const next = (n + list.length) % list.length;
    return [next, next === i ? 0 : n > i ? 1 : -1];
  }), [list.length]);

  useEffect(() => { setPage([0, 0]); }, [images]);
  useEffect(() => {
    const i = focusImage ? list.indexOf(focusImage) : -1;
    if (i >= 0) go(i);
  }, [focusImage]); // eslint-disable-line react-hooks/exhaustive-deps

  const onKey = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
  };
  const variants = {
    enter: (d) => ({ x: reduced ? 0 : d >= 0 ? "28%" : "-28%", opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (d) => ({ x: reduced ? 0 : d >= 0 ? "-28%" : "28%", opacity: 0 }),
  };

  return (
    <div ref={ref} className="select-none" role="region" aria-roledescription="carousel" aria-label={`${title} photos`} tabIndex={0} onKeyDown={onKey}>
      <div
        className="group relative aspect-[4/5] touch-pan-y overflow-hidden rounded-card bg-tile"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
        }}
      >
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={index}
            custom={dir}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: reduced ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
            drag={list.length > 1 && !reduced ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.25}
            onDragEnd={(_, info) => {
              if (info.offset.x < -SWIPE || info.velocity.x < -500) go(index + 1);
              else if (info.offset.x > SWIPE || info.velocity.x > 500) go(index - 1);
            }}
            className="absolute inset-0"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${list.length}`}
          >
            <div className="h-full w-full transition-transform duration-300 ease-out [@media(hover:hover)]:group-hover:scale-[1.7] [@media(hover:hover)]:cursor-zoom-in" style={{ transformOrigin: origin }}>
              <Img src={list[index]} alt={`${title} – photo ${index + 1}`} ratio={null} priority={index === 0} sizes="(min-width:1024px) 50vw, 100vw" imgClassName="pointer-events-none" />
            </div>
          </motion.div>
        </AnimatePresence>

        {list.length > 1 && (
          <>
            <IconButton icon={CaretLeft} label="Previous photo" variant="solid" tooltip={false} onClick={() => go(index - 1)} className="absolute left-3 top-1/2 z-10 hidden -translate-y-1/2 bg-surface/90 opacity-0 shadow-float transition-opacity focus-visible:opacity-100 group-hover:opacity-100 lg:grid" />
            <IconButton icon={CaretRight} label="Next photo" variant="solid" tooltip={false} onClick={() => go(index + 1)} className="absolute right-3 top-1/2 z-10 hidden -translate-y-1/2 bg-surface/90 opacity-0 shadow-float transition-opacity focus-visible:opacity-100 group-hover:opacity-100 lg:grid" />
            <div className="absolute inset-x-0 bottom-3 z-10 flex justify-center gap-1.5 lg:hidden" aria-hidden="true">
              {list.map((_, i) => <span key={i} className={`h-1.5 rounded-pill bg-surface shadow transition-all ${i === index ? "w-5 opacity-100" : "w-1.5 opacity-60"}`} />)}
            </div>
          </>
        )}
      </div>

      {list.length > 1 && (
        <ul className="no-scrollbar mt-3 hidden gap-2 overflow-x-auto lg:flex" aria-label="Photo thumbnails">
          {list.map((src, i) => (
            <li key={`${src}-${i}`} className="w-16 shrink-0">
              <button type="button" onClick={() => go(i)} aria-label={`Show photo ${i + 1}`} aria-current={i === index} className={`block w-full overflow-hidden rounded-tile border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${i === index ? "border-ink" : "border-transparent opacity-70 hover:opacity-100"}`}>
                <Img src={src} alt="" ratio="4/5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});
export default Gallery;
