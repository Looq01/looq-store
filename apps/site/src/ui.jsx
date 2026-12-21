import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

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

export function Eyebrow({ children, className = "" }) {
  return <p className={`text-label font-bold uppercase tracking-[0.14em] text-accent ${className}`}>{children}</p>;
}

export function SectionHead({ eyebrow, title, sub, align = "left", className = "" }) {
  const c = align === "center" ? "mx-auto text-center" : "";
  return (
    <Reveal className={`max-w-[720px] ${c} ${className}`}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="mt-3 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[48px]">{title}</h2>
      {sub && <p className="mt-4 text-[17px] leading-7 text-ink-muted sm:text-[19px] sm:leading-8">{sub}</p>}
    </Reveal>
  );
}

export function CtaButton({ href, children, variant = "primary", icon: Icon, className = "", ...rest }) {
  const base = "inline-flex h-12 items-center justify-center gap-2 rounded-pill px-6 text-[15px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2";
  const look = variant === "primary" ? "bg-ink text-white hover:bg-ink/85" : variant === "light" ? "bg-white text-ink hover:bg-white/90" : "border border-border bg-surface text-ink hover:border-ink";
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
