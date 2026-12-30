import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "@phosphor-icons/react";

/** Applied-filter chips with × per chip and "Clear all". */
export default function ActiveFilters({ chips, onRemove, onClear }) {
  const reduced = useReducedMotion();
  if (!chips.length) return null;
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Applied filters">
      <AnimatePresence initial={false}>
        {chips.map((c) => (
          <motion.li key={c.k} layout={!reduced} initial={reduced ? false : { opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.16 }}>
            <button type="button" onClick={() => onRemove(c)} aria-label={`Remove filter ${c.label}`} className="inline-flex h-8 max-lg:h-11 max-w-[16rem] items-center gap-1.5 rounded-pill border border-border bg-surface px-3 text-label text-ink hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
              <span className="truncate">{c.label}</span> <X size={11} weight="bold" aria-hidden="true" className="shrink-0" />
            </button>
          </motion.li>
        ))}
      </AnimatePresence>
      <li><button type="button" onClick={onClear} className="ls-tap rounded-[4px] px-1.5 text-label font-semibold text-accent underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">Clear all</button></li>
    </ul>
  );
}
