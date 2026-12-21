import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { spring, duration, easeOut } from "./tokens";
import Truncate from "./Truncate";

/** Slides up with backdrop fade; drag handle down to dismiss. */
export default function BottomSheet({ open, onClose, title, children, className = "" }) {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[10020] flex items-end justify-center">
          <motion.div
            className="absolute inset-0 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : duration.base, ease: easeOut }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title || "Sheet"}
            className={`relative flex max-h-[90dvh] w-full max-w-xl flex-col rounded-t-sheet bg-surface font-inter text-ink shadow-float ${className}`}
            style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
            initial={{ y: reduced ? 0 : "100%", opacity: reduced ? 0 : 1 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: reduced ? 0 : "100%", opacity: reduced ? 0 : 1 }}
            transition={reduced ? { duration: 0 } : spring}
            drag={reduced ? false : "y"}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.4 }}
            onDragEnd={(_, info) => (info.offset.y > 100 || info.velocity.y > 500) && onClose?.()}
          >
            <div className="flex justify-center pt-3 pb-2" aria-hidden="true">
              <span className="h-1.5 w-10 rounded-pill bg-border" />
            </div>
            {title && (
              <div className="px-5 pb-3">
                <Truncate as="h2" className="text-title">{title}</Truncate>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
