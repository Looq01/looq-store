import { motion, useReducedMotion } from "motion/react";
import { HandWaving } from "@phosphor-icons/react";

/** A drawn hand that waves from the wrist, with two small motion arcs that sweep in while it moves. `play` changes restart it. */
export default function WavingHand({ size = 28, play = 0, loops = 1, delay = 0 }) {
  const reduced = useReducedMotion();
  const t = { duration: 1.2, delay, repeat: Math.max(0, loops - 1), repeatDelay: 0.5, ease: "easeInOut" };
  return (
    <span aria-hidden="true" className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <motion.span
        key={`h${play}`}
        className="inline-grid place-items-center"
        style={{ transformOrigin: "35% 90%" }}
        animate={reduced ? undefined : { rotate: [0, 16, -8, 16, -4, 10, 0] }}
        transition={t}
      >
        <HandWaving size={size} weight="fill" />
      </motion.span>
      {!reduced && (
        <svg key={`a${play}`} viewBox="0 0 24 24" className="pointer-events-none absolute -right-[22%] -top-[18%] h-[55%] w-[55%] overflow-visible" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          {["M6 3.5c3 .4 5.6 2.6 6.4 5.6", "M5 9c1.6.3 2.9 1.4 3.3 3"].map((d, i) => (
            <motion.path key={d} d={d} initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1, 1], opacity: [0, 0.9, 0] }}
              transition={{ ...t, duration: 1.2, delay: delay + 0.1 + i * 0.12 }} />
          ))}
        </svg>
      )}
    </span>
  );
}
