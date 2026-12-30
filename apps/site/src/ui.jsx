import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";

export const VIEWPORT = { once: true, margin: "-80px" };
export const ease = [0.22, 1, 0.36, 1];

/** Fades and lifts children in when they scroll into view. */
export function Reveal({ children, delay = 0, y = 24, className = "", as = "div" }) {
  const reduced = useReducedMotion();
  const M = motion[as];
  return (
    <M
      className={className}
      initial={reduced ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.7, ease, delay }}
    >
      {children}
    </M>
  );
}

/** Staggers its direct <Item> children in. */
export function Stagger({ children, className = "", gap = 0.08 }) {
  return (
    <motion.div className={className} initial="hidden" whileInView="show" viewport={VIEWPORT} variants={{ hidden: {}, show: { transition: { staggerChildren: gap } } }}>
      {children}
    </motion.div>
  );
}
export function Item({ children, className = "" }) {
  const reduced = useReducedMotion();
  return (
    <motion.div className={className} variants={reduced ? {} : { hidden: { opacity: 0, y: 22 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease } } }}>
      {children}
    </motion.div>
  );
}

export function Container({ children, className = "" }) {
  return <div className={`mx-auto w-full max-w-[1240px] px-5 sm:px-8 ${className}`}>{children}</div>;
}

/** The brand wordmark. ONE word on one yellow block: looqstore.com.
 *  It used to be "looq" + a dot + a separate yellow block reading "store", which on screen read as
 *  "looq. store" - a different name from the one we own. Nothing here may put a dot, a space or a
 *  line break inside the word. */
export function Wordmark({ className = "" }) {
  return (<a href="/" aria-label="looqstore.com home" className={`inline-flex items-center text-[24px] font-extrabold leading-none tracking-[-0.045em] text-ink ${className}`}><span className="rounded-[8px] bg-accent px-2 py-1 tracking-[-0.03em] text-ink">looqstore<span className="text-[0.62em] text-accent-strong">.com</span></span></a>);
}

export function Eyebrow({ children, className = "" }) {
  return <p className={`text-label font-bold uppercase tracking-[0.14em] text-accent-strong ${className}`}>{children}</p>;
}

/** A heading whose words rise out of a soft blur one after another as it scrolls into view. */
export function WordsIn({ text, className = "", as = "h2", delay = 0, id }) {
  const reduced = useReducedMotion();
  const M = motion[as];
  if (typeof text !== "string" || reduced) return <M id={id} className={className}>{text}</M>;
  const words = text.split(" ");
  return (
    <M id={id} className={className} initial="hidden" whileInView="show" viewport={VIEWPORT} aria-label={text}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.055, delayChildren: delay } } }}>
      {words.map((w, i) => (
        <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[0.08em] align-bottom">
          <motion.span className="inline-block" variants={{ hidden: { y: "105%", opacity: 0, filter: "blur(6px)" }, show: { y: "0%", opacity: 1, filter: "blur(0px)", transition: { duration: 0.65, ease } } }}>
            {w}
          </motion.span>
          {i < words.length - 1 ? "\u00a0" : ""}
        </span>
      ))}
    </M>
  );
}

export function SectionHead({ eyebrow, title, sub, align = "left", className = "" }) {
  const c = align === "center" ? "mx-auto text-center" : "";
  return (
    <div className={`max-w-[720px] ${c} ${className}`}>
      {eyebrow && <Reveal y={12}><Eyebrow>{eyebrow}</Eyebrow></Reveal>}
      <WordsIn text={title} className="mt-3 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[48px]" />
      {sub && <Reveal delay={0.25} y={16}><p className="mt-4 text-[17px] leading-7 text-ink-muted sm:text-[19px] sm:leading-8">{sub}</p></Reveal>}
    </div>
  );
}

/** Moves and tilts its child gently against the scroll, so demo panels feel like they float. */
export function Parallax({ children, className = "", amount = 50, tilt = 4, scaleFrom = 0.94 }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  const y = useTransform(p, [0, 1], [amount, -amount]);
  const rotateX = useTransform(p, [0, 0.45, 1], [tilt, 0, -tilt / 2]);
  const scale = useTransform(p, [0, 0.4, 1], [scaleFrom, 1, 1]);
  return (
    <div ref={ref} className={className} style={{ perspective: 1200 }}>
      <motion.div style={reduced ? undefined : { y, rotateX, scale, transformOrigin: "50% 100%" }}>{children}</motion.div>
    </div>
  );
}

export function CtaButton({ href, children, variant = "primary", icon: Icon, className = "", ...rest }) {
  const base = "inline-flex h-12 items-center justify-center gap-2 rounded-pill px-6 text-[15px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2";
  const look = variant === "primary" ? "bg-accent text-ink hover:bg-accent/80" : variant === "light" ? "bg-white text-ink hover:bg-white/90" : "border border-border bg-surface text-ink hover:border-ink";
  return (
    <a href={href} className={`${base} ${look} ${className}`} {...rest}>
      {Icon && <Icon size={18} weight="bold" aria-hidden="true" />}
      {children}
    </a>
  );
}

/** A number that ticks every `ms` while `active` (frozen under reduced motion). */
export function useTick(ms, active = true) {
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!active || reduced) return undefined;
    const id = setInterval(() => setN((x) => x + 1), ms);
    return () => clearInterval(id);
  }, [ms, active, reduced]);
  return n;
}

/** True while the element is at least partly on screen. */
export function useOnScreen(ref, margin = "0px") {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin]);
  return on;
}

/** Types `text` out once `start` is true. */
export function useTyped(text, start, speed = 45) {
  const [n, setN] = useState(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!start) { setN(0); return undefined; }
    if (reduced) { setN(text.length); return undefined; }
    setN(0);
    const id = setInterval(() => setN((x) => (x >= text.length ? (clearInterval(id), x) : x + 1)), speed);
    return () => clearInterval(id);
  }, [text, start, speed, reduced]);
  return text.slice(0, n);
}

export function useRefOnScreen(margin) {
  const ref = useRef(null);
  return [ref, useOnScreen(ref, margin)];
}
