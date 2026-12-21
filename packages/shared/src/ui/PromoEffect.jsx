import { useEffect, useRef } from "react";

export const PROMO_EFFECTS = ["none", "shimmer", "lightning", "glow", "sparkle"];

const STAR = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" /></svg>
);
const SPARKS = [
  { top: "8%", left: "12%", d: "0s" }, { top: "18%", right: "10%", d: ".7s" },
  { bottom: "14%", left: "22%", d: "1.3s" }, { bottom: "22%", right: "18%", d: "1.9s" },
];

/**
 * Wraps any card with a backend-driven promo effect (CSS only, GPU-friendly).
 * effect: none | shimmer | lightning | glow | sparkle; color: any CSS colour.
 * Animations pause when scrolled offscreen and are disabled for reduced motion.
 */
export default function PromoEffect({ effect = "none", color, radius = "rounded-card", className = "", children }) {
  const ref = useRef(null);
  const on = effect && effect !== "none" && PROMO_EFFECTS.includes(effect);

  useEffect(() => {
    const el = ref.current;
    if (!on || !el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([e]) => { el.dataset.paused = e.isIntersecting ? "false" : "true"; });
    io.observe(el);
    return () => io.disconnect();
  }, [on]);

  if (!on) return <div className={`min-w-0 ${className}`}>{children}</div>;
  return (
    <div ref={ref} className={`fx min-w-0 ${radius} ${className}`} style={color ? { "--fx": color } : undefined}>
      {children}
      {effect === "shimmer" && <span className={`fx-layer fx-shimmer ${radius}`} aria-hidden="true" />}
      {effect === "glow" && <span className={`fx-layer fx-glow ${radius}`} aria-hidden="true" />}
      {effect === "lightning" && (
        <>
          <span className={`fx-layer fx-lightning ${radius}`} aria-hidden="true" />
        </>
      )}
      {effect === "sparkle" && (
        <span className="fx-layer" aria-hidden="true">
          {SPARKS.map(({ d, ...pos }, i) => <span key={i} className="fx-spark" style={{ ...pos, animationDelay: d }}>{STAR}</span>)}
        </span>
      )}
    </div>
  );
}
