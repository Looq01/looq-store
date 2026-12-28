import { motion, useReducedMotion } from "motion/react";
import { Minus, Plus } from "@phosphor-icons/react";
import { spring } from "@looq-store/shared/ui";

/** − 1 + control with tap feedback. `max` null = unlimited. */
export default function QtyStepper({ value, onChange, min = 1, max = null, size = "md", label = "Quantity", disabled = false }) {
  const reduced = useReducedMotion();
  const dim = size === "sm" ? "h-8" : "h-11";
  const btn = `relative grid ${size === "sm" ? "w-8 after:absolute after:-inset-x-1.5 after:-inset-y-1.5 after:content-['']" : "w-11"} first:rounded-l-full last:rounded-r-full place-items-center text-ink transition-colors hover:bg-tile disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink`;
  const tap = reduced ? undefined : { scale: 0.85 };
  return (
    <div role="group" aria-label={label} className={`inline-flex ${dim} items-stretch rounded-pill border border-border bg-surface`}>
      <motion.button type="button" whileTap={tap} transition={spring} className={btn} aria-label="Decrease quantity" disabled={disabled || value <= min} onClick={() => onChange(value - 1)}>
        <Minus size={size === "sm" ? 14 : 16} weight="bold" aria-hidden="true" />
      </motion.button>
      <span className={`grid ${size === "sm" ? "min-w-7 text-label" : "min-w-9 text-body"} place-items-center font-semibold tabular-nums text-ink`} aria-live="polite">{value}</span>
      <motion.button type="button" whileTap={tap} transition={spring} className={btn} aria-label="Increase quantity" disabled={disabled || (max !== null && value >= max)} onClick={() => onChange(value + 1)}>
        <Plus size={size === "sm" ? 14 : 16} weight="bold" aria-hidden="true" />
      </motion.button>
    </div>
  );
}
