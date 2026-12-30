import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "@phosphor-icons/react";
import { spring } from "@looq-store/shared/ui";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';

/**
 * Bottom sheet for phones (filters, menu): spring slide-up, backdrop fade, scroll lock, Esc, focus trap.
 * `footer` stays pinned under the scrolling content. No drag-to-dismiss on purpose (sliders and scroll live inside).
 */
export default function Sheet({ open, onClose, title, children, footer, height = "auto", headerExtra }) {
  const reduced = useReducedMotion();
  const panel = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const prevFocus = document.activeElement;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const t = setTimeout(() => panel.current?.querySelector("[data-autofocus]")?.focus(), 60);
    const onKey = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); closeRef.current?.(); return; }
      if (e.key !== "Tab" || !panel.current) return;
      const nodes = [...panel.current.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [open]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[10045] flex items-end justify-center font-inter">
          <motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.2 }} onClick={onClose} aria-hidden="true" />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="relative flex w-full max-w-xl flex-col rounded-t-sheet bg-surface text-ink shadow-float"
            style={{ height: height === "full" ? "92dvh" : undefined, maxHeight: "92dvh", paddingBottom: "env(safe-area-inset-bottom)" }}
            initial={reduced ? { opacity: 0 } : { y: "100%" }}
            animate={reduced ? { opacity: 1 } : { y: 0 }}
            exit={reduced ? { opacity: 0 } : { y: "100%" }}
            transition={reduced ? { duration: 0 } : { ...spring, stiffness: 340, damping: 34 }}
          >
            <div className="flex shrink-0 items-center gap-2 border-b border-border px-5 py-2.5">
              <h2 className="min-w-0 flex-1 truncate text-title">{title}</h2>
              {headerExtra}
              <button type="button" data-autofocus onClick={onClose} aria-label="Close" className="grid h-11 w-11 shrink-0 place-items-center rounded-pill text-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
            {footer && <div className="shrink-0 border-t border-border bg-surface px-5 py-3">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
