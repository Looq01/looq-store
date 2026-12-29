import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useStore } from "../store/StoreProvider";
import { api } from "../lib/api";
import { useSWR } from "../lib/swr";
import { isInternal, safeHref } from "../lib/format";
import Container from "../components/Container";
import StoreImg from "../components/StoreImg";
import Media from "./Media";

const HEIGHT = {
  sm: "h-[240px] sm:h-[300px] lg:h-[340px]",
  md: "h-[320px] sm:h-[420px] lg:h-[500px] 2xl:h-[560px]",
  lg: "h-[400px] sm:h-[520px] lg:h-[640px] 2xl:h-[720px]",
  screen: "h-[calc(100dvh-64px)] min-h-[420px] lg:h-[calc(100dvh-76px)]",
};
const ALIGN = { left: "items-start text-left", center: "items-center text-center", right: "items-end text-right" };
const ease = [0.22, 1, 0.36, 1];

function Cta({ href, children, tone = "light" }) {
  const h = safeHref(href) || "/shop";
  const cls = `group inline-flex h-12 items-center gap-2 rounded-[12px] px-6 text-body font-semibold transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${tone === "light" ? "bg-white text-black focus-visible:ring-white focus-visible:ring-offset-black" : "bg-ink text-bg focus-visible:ring-ink"}`;
  const body = <>{children}<ArrowRight size={18} weight="bold" className="transition-transform group-hover:translate-x-1" aria-hidden="true" /></>;
  return isInternal(h) ? <Link to={h} className={cls}>{body}</Link> : <a href={h} className={cls} {...(/^https?:/i.test(h) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{body}</a>;
}

function SlideText({ slide, align, first, dark }) {
  const reduced = useReducedMotion();
  const H = first ? "h1" : "h2";
  const item = (i) => ({ initial: reduced ? false : { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.55, delay: 0.08 * i, ease } });
  return (
    <div className={`flex max-w-xl flex-col gap-3 ${ALIGN[align] || ALIGN.left} ${dark ? "text-white" : "text-ink"}`}>
      {slide.eyebrow && <motion.p {...item(0)} className="text-[12px] font-semibold uppercase tracking-[0.14em] opacity-90">{slide.eyebrow}</motion.p>}
      {slide.title && <motion.div {...item(1)}><H className="text-balance text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[44px] lg:text-[56px]">{slide.title}</H></motion.div>}
      {slide.subtitle && <motion.p {...item(2)} className="max-w-md text-[16px] leading-6 opacity-90 sm:text-[17px]">{slide.subtitle}</motion.p>}
      {slide.cta && <motion.div {...item(3)} className="mt-3"><Cta href={slide.href} tone={dark ? "light" : "dark"}>{slide.cta}</Cta></motion.div>}
    </div>
  );
}

/** One full-bleed slide: media, dark overlay (0-80 %), text positioned by `align`; a slide with a link but no button is one big link. */
function Slide({ slide, overlay, align, first, priority }) {
  const hasMedia = !!slide.media?.url;
  const href = safeHref(slide.href);
  return (
    <div className="absolute inset-0">
      <div className="absolute inset-0"><Media media={slide.media} priority={priority} alt={slide.title ? "" : slide.media?.alt} /></div>
      {hasMedia && overlay > 0 && <div className="absolute inset-0" style={{ background: `rgba(0,0,0,${overlay / 100})` }} aria-hidden="true" />}
      {href && !slide.cta && (isInternal(href)
        ? <Link to={href} aria-label={slide.title || slide.media?.alt || "Open"} className="absolute inset-0 z-[1] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-white" />
        : <a href={href} aria-label={slide.title || slide.media?.alt || "Open"} className="absolute inset-0 z-[1]" />)}
      {(slide.title || slide.eyebrow || slide.subtitle || slide.cta) && (
        <div className={`pointer-events-none absolute inset-0 z-[2] flex ${align === "center" ? "justify-center" : align === "right" ? "justify-end" : "justify-start"} items-center`}>
          <Container className={`flex ${align === "center" ? "justify-center" : align === "right" ? "justify-end" : "justify-start"}`}>
            <div className="pointer-events-auto"><SlideText slide={slide} align={align} first={first} dark={hasMedia} /></div>
          </Container>
        </div>
      )}
    </div>
  );
}

function Carousel({ slides, overlay, align, height, autoplayMs, first }) {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dir, setDir] = useState(1);
  const dragged = useRef(false);
  const n = slides.length;
  const go = useCallback((to) => { setDir(to >= i ? 1 : -1); setI(((to % n) + n) % n); }, [i, n]);

  useEffect(() => {
    if (n < 2 || paused || reduced || !(autoplayMs > 0)) return undefined;
    const t = setInterval(() => { if (document.visibilityState === "visible") { setDir(1); setI((x) => (x + 1) % n); } }, Math.max(2500, autoplayMs));
    return () => clearInterval(t);
  }, [n, paused, reduced, autoplayMs]);

  const slide = slides[i];
  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured"
      className={`group/hero relative w-full overflow-hidden bg-tile ${HEIGHT[height] || HEIGHT.md}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <AnimatePresence initial={false} custom={dir}>
        <motion.div
          key={i}
          role="group"
          aria-roledescription="slide"
          aria-label={`${i + 1} of ${n}`}
          className="absolute inset-0 touch-pan-y"
          custom={dir}
          initial={reduced ? false : { opacity: 0, x: dir * 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: reduced ? 0 : dir * -40 }}
          transition={{ duration: reduced ? 0 : 0.45, ease }}
          drag={n > 1 && !reduced ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.25}
          onDragStart={() => { dragged.current = true; }}
          onDragEnd={(_, info) => {
            setTimeout(() => { dragged.current = false; }, 0);
            if (info.offset.x < -60 || info.velocity.x < -400) go(i + 1);
            else if (info.offset.x > 60 || info.velocity.x > 400) go(i - 1);
          }}
          onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); } }}
        >
          <Slide slide={slide} overlay={overlay} align={align} first={first && i === 0} priority={first && i === 0} />
        </motion.div>
      </AnimatePresence>
      {n > 1 && (
        <>
          <button type="button" aria-label="Previous slide" onClick={() => go(i - 1)} className="absolute left-3 top-1/2 z-[3] hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-pill bg-white/85 text-black opacity-0 shadow-float transition-opacity focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black group-hover/hero:opacity-100 md:grid"><CaretLeft size={20} weight="bold" aria-hidden="true" /></button>
          <button type="button" aria-label="Next slide" onClick={() => go(i + 1)} className="absolute right-3 top-1/2 z-[3] hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-pill bg-white/85 text-black opacity-0 shadow-float transition-opacity focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black group-hover/hero:opacity-100 md:grid"><CaretRight size={20} weight="bold" aria-hidden="true" /></button>
          <div className="absolute inset-x-0 bottom-3 z-[3] flex justify-center gap-1.5">
            {slides.map((_, k) => (
              <button key={k} type="button" aria-label={`Go to slide ${k + 1}`} aria-current={k === i} onClick={() => go(k)} className="grid h-6 w-6 place-items-center focus-visible:outline-none">
                <span className={`block h-1.5 rounded-pill bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.2)] transition-all duration-300 ${k === i ? "w-6 opacity-100" : "w-1.5 opacity-60"}`} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Split({ slide, height, align, first }) {
  const reduced = useReducedMotion();
  return (
    <Container className={`grid items-center gap-8 py-6 lg:grid-cols-2 lg:gap-14 ${first ? "" : ""}`}>
      <div className="order-2 lg:order-1"><SlideText slide={slide} align={align === "right" ? "left" : align} first={first} dark={false} /></div>
      <motion.div
        className={`relative order-1 overflow-hidden rounded-card bg-tile lg:order-2 ${HEIGHT[height === "screen" ? "lg" : height] || HEIGHT.md}`}
        initial={reduced ? false : { opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.7, ease }}
      >
        <Media media={slide.media} priority={first} maxWidth={960} sizes="(min-width:1024px) 50vw, 100vw" alt={slide.title ? "" : slide.media?.alt} />
      </motion.div>
    </Container>
  );
}

/**
 * The hero when the owner has not set a picture. A full-bleed empty band looks broken, so this
 * lays the text beside a collage of the shop's own newest products - the one image set every
 * connected store is guaranteed to have. Falls back to text alone if the shop has no photos yet.
 */
function ProductHero({ slide, align, first }) {
  const reduced = useReducedMotion();
  const { data, loading } = useSWR("hero:collage", () => api.products({ sort: "newest", limit: 8 }), { ttl: 60000 });
  const shots = [...new Set((data?.items || []).map((p) => p.images?.[0]).filter(Boolean))].slice(0, 3);
  const text = (
    <div className="order-2 lg:order-1">
      <SlideText slide={slide} align={align === "right" ? "left" : align} first={first} dark={false} />
    </div>
  );
  // while the photos are on their way keep the two-column frame, so the text doesn't jump when they land
  if (!loading && shots.length < 3) {
    return <Container className={`flex min-h-[240px] items-center py-14 sm:py-20 ${align === "center" ? "justify-center" : ""}`}>{text}</Container>;
  }
  const tile = "overflow-hidden rounded-card bg-tile";
  const shot = (i) => shots[i] && <StoreImg src={shots[i]} alt="" ratio={null} priority={first} maxWidth={600} sizes="(min-width:1024px) 25vw, 50vw" />;
  return (
    <Container className="grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-2 lg:gap-14">
      {text}
      <motion.div
        className="order-1 grid h-[260px] grid-cols-2 grid-rows-2 gap-3 sm:h-[340px] lg:order-2 lg:h-[400px]"
        initial={reduced ? false : { opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.7, ease }}
        aria-hidden="true"
      >
        <div className={`${tile} row-span-2`}>{shot(0)}</div>
        <div className={tile}>{shot(1)}</div>
        <div className={tile}>{shot(2)}</div>
      </motion.div>
    </Container>
  );
}

export default function Hero({ section, index }) {
  const { config } = useStore();
  const p = section.props || {};
  let slides = (Array.isArray(p.slides) ? p.slides : []).filter((s) => s && (s.media?.url || s.title));
  if (!slides.length) {
    const h = config.hero || {};
    if (h.title || h.imageUrl) slides = [{ media: h.imageUrl ? { kind: "image", url: h.imageUrl, alt: h.title } : undefined, eyebrow: h.eyebrow, title: h.title || config.storeName, subtitle: h.subtitle, cta: h.cta || "Shop now", href: "/shop" }];
  }
  if (!slides.length) return null;
  const layout = ["single", "split", "carousel"].includes(p.layout) ? p.layout : "single";
  const height = HEIGHT[p.height] ? p.height : "md";
  const overlay = Math.max(0, Math.min(80, Number(p.overlay ?? 25) || 0));
  const align = ALIGN[p.align] ? p.align : "left";
  const first = index === 0;
  // no picture anywhere in this slide: the empty-band layouts have nothing to show, so use the collage
  const bare = layout === "carousel" && slides.length > 1 ? !slides.some((s) => s.media?.url) : !slides[0].media?.url;
  if (bare) return <ProductHero slide={slides[0]} align={align} first={first} />;
  if (layout === "split") return <Split slide={slides[0]} height={height} align={align} first={first} />;
  if (layout === "carousel" && slides.length > 1) return <Carousel slides={slides} overlay={overlay} align={align} height={height} autoplayMs={p.autoplayMs === undefined ? 6000 : Number(p.autoplayMs) || 0} first={first} />;
  return (
    <div className={`relative w-full overflow-hidden bg-tile ${HEIGHT[height]}`}>
      <Slide slide={slides[0]} overlay={overlay} align={align} first={first} priority={first} />
    </div>
  );
}
