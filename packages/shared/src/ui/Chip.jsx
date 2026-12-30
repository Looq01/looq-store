import { motion, useReducedMotion } from "motion/react";
import { spring, press } from "./tokens";

export default function Chip({ label, count, selected = false, onClick, className = "", ...rest }) {
  const reduced = useReducedMotion();
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      whileTap={reduced ? undefined : press}
      transition={spring}
      className={`ls-hit inline-flex h-9 shrink-0 items-center gap-1.5 rounded-pill px-4 font-inter text-label transition-colors
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-bg
        ${selected ? "bg-primary text-primary-ink" : "border border-border bg-surface text-ink hover:bg-tile"} ${className}`}
      {...rest}
    >
      <span className="max-w-[10rem] truncate">{label}</span>
      {count != null && <span className={selected ? "opacity-70" : "text-ink-muted"}>{count}</span>}
    </motion.button>
  );
}
