import { useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretDown } from "@phosphor-icons/react";

const KEY = "looq.filters.open.v1";
const read = () => { try { return JSON.parse(window.localStorage.getItem(KEY) || "{}") || {}; } catch { return {}; } };
const write = (id, v) => { try { window.localStorage.setItem(KEY, JSON.stringify({ ...read(), [id]: v })); } catch { /* private mode */ } };

/** Collapsible filter section. Open/closed state is remembered per group id. */
export default function FilterGroup({ id, title, badge = 0, defaultOpen = true, children }) {
  const reduced = useReducedMotion();
  const uid = useId();
  const [open, setOpen] = useState(() => { const m = read(); return id in m ? !!m[id] : defaultOpen; });
  const toggle = () => setOpen((o) => { write(id, !o); return !o; });
  return (
    <section className="border-b border-border py-4 first:pt-0 last:border-b-0">
      <h3>
        <button type="button" aria-expanded={open} aria-controls={`${uid}-panel`} onClick={toggle} className="relative -my-3 flex min-h-11 w-full items-center justify-between gap-2 rounded-[4px] lg:my-0 lg:min-h-0 text-left text-label font-semibold uppercase tracking-[0.06em] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate">{title}</span>
            {badge > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-pill bg-ink px-1.5 text-xs font-semibold leading-none text-bg">{badge}</span>}
          </span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: reduced ? 0 : 0.2 }} className="grid shrink-0 place-items-center text-ink-muted" aria-hidden="true"><CaretDown size={14} weight="bold" /></motion.span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={`${uid}-panel`}
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="-mx-1 overflow-hidden px-1"
          >
            <div className="pt-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
