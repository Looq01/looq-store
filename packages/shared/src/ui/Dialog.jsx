import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "@phosphor-icons/react";
import { easeOut, spring } from "./tokens";
import IconButton from "./IconButton";
import { useIsMobile } from "./Popover";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
let locks = 0;

/**
 * Modal shell. Portal, backdrop blur, focus trap, Esc to close, scroll lock, fade+scale motion (bottom sheet on mobile).
 * `footer` is right-aligned. For a <form>, wrap Dialog content yourself and put submit in `footer` with form="id".
 */
export default function Dialog({ open, onClose, title, description, children, footer, size = "lg", dismissable = true, className = "" }) {
  const reduced = useReducedMotion();
  const mobile = useIsMobile();
  const panelRef = useRef(null);
  const prev = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!open) return undefined;
    prev.current = document.activeElement;
    locks += 1;
    if (locks === 1) document.documentElement.style.overflow = "hidden";
    const t = setTimeout(() => {
      const el = panelRef.current;
      if (!el || el.contains(document.activeElement)) return;
      (el.querySelector("[data-autofocus]") || el.querySelector(FOCUSABLE) || el).focus();
    }, 30);
    return () => {
      clearTimeout(t);
      locks -= 1;
      if (locks === 0) document.documentElement.style.overflow = "";
      prev.current?.focus?.();
    };
  }, [open]);

  const onKeyDown = (e) => {
    if (e.key === "Escape" && dismissable) {
      e.stopPropagation();
      onClose?.();
      return;
    }
    if (e.key !== "Tab") return;
    const nodes = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
    if (!nodes.length) { e.preventDefault(); return; }
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  const max = { sm: "sm:max-w-sm", md: "sm:max-w-md", lg: "sm:max-w-lg", xl: "sm:max-w-2xl" }[size] || "sm:max-w-lg";
  const dur = reduced ? 0 : 0.18;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[10000] flex items-end justify-center sm:items-center sm:p-4" onKeyDown={onKeyDown}>
          <motion.div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: dur, ease: easeOut }}
            onClick={dismissable ? onClose : undefined}
            aria-hidden="true"
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            aria-describedby={description ? descId : undefined}
            tabIndex={-1}
            initial={mobile ? { y: reduced ? 0 : "100%" } : { opacity: 0, scale: reduced ? 1 : 0.98 }}
            animate={mobile ? { y: 0 } : { opacity: 1, scale: 1 }}
            exit={mobile ? { y: reduced ? 0 : "100%" } : { opacity: 0, scale: reduced ? 1 : 0.98 }}
            transition={mobile ? (reduced ? { duration: 0 } : spring) : { duration: dur, ease: easeOut }}
            style={{ paddingBottom: mobile ? "calc(env(safe-area-inset-bottom) + 1.5rem)" : undefined }}
            className={`relative flex max-h-[92dvh] w-full flex-col rounded-t-sheet bg-surface p-6 font-inter text-ink shadow-float outline-none sm:rounded-card ${max} ${className}`}
          >
            {mobile && <span className="mx-auto -mt-2 mb-3 h-1.5 w-10 shrink-0 rounded-pill bg-border" aria-hidden="true" />}
            <div className="mb-4 flex shrink-0 items-start justify-between gap-3">
              <div className="min-w-0">
                {title && <h2 id={titleId} className="text-title">{title}</h2>}
                {description && <p id={descId} className="mt-1 text-body text-ink-muted">{description}</p>}
              </div>
              {dismissable && <IconButton icon={X} label="Close" size="sm" onClick={onClose} className="-mr-1.5 -mt-1" />}
            </div>
            {/* 4px of room on every side, cancelled by the margin: a scroll box clips the focus ring (2px + 2px offset) */}
            <div className="-m-1 min-h-0 flex-1 overflow-y-auto p-1">{children}</div>
            {footer && <div className="mt-6 flex shrink-0 flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
