import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check } from "@phosphor-icons/react";
import { spring, press } from "./tokens";
import Spinner from "./Spinner";
import Tooltip from "./Tooltip";
import useOnline from "./useOnline";

/**
 * STATE RULES
 *  default   : idle.
 *  hover     : slight fade / tint (pointer devices only).
 *  pressed   : scale .97 spring.
 *  focus     : 2px ring on keyboard focus only (focus-visible).
 *  disabled  : opacity .45, no pointer, aria-disabled; `disabledReason` shows a tooltip. The button stays
 *              focusable-by-tooltip but clicks are swallowed (so screen readers still hear it).
 *  loading   : spinner replaces the icon, label kept (width never jumps), aria-busy, clicks blocked.
 *  success   : set `success` true after an action completes; check icon morphs in for `successMs` (1200)
 *              then `onSuccessDone` fires (parent resets its flag).
 */
const variants = {
  primary: "bg-primary text-primary-ink hover:bg-primary-hover",
  secondary: "border border-border bg-surface text-ink hover:bg-tile",
  ghost: "bg-transparent text-ink hover:bg-tile",
  danger: "bg-danger text-white hover:opacity-90",
  accent: "bg-accent text-accent-ink hover:opacity-90",
  outline: "border border-border bg-transparent text-ink hover:bg-tile", // legacy alias of secondary
};
const sizes = { sm: "h-9 px-4", md: "h-11 px-5", lg: "h-12 px-6 text-body" };

export default function Button({
  variant = "primary",
  size = "md",
  icon: Icon,
  loading = false,
  success = false,
  successMs = 1200,
  onSuccessDone,
  disabled = false,
  disabledReason,
  needsNetwork = false, // disabled with a tooltip while offline
  fullWidth = false,
  type = "button",
  className = "",
  onClick,
  children,
  ...rest
}) {
  const reduced = useReducedMotion();
  const online = useOnline();
  const offlineBlocked = needsNetwork && !online;
  const doneRef = useRef(onSuccessDone);
  doneRef.current = onSuccessDone;
  const [showOk, setShowOk] = useState(false);

  useEffect(() => {
    if (!success) return;
    setShowOk(true);
    const t = setTimeout(() => {
      setShowOk(false);
      doneRef.current?.();
    }, successMs);
    return () => clearTimeout(t);
  }, [success, successMs]);

  const isDisabled = disabled || offlineBlocked;
  const reason = offlineBlocked ? "You're offline. Reconnect to use this." : disabledReason;
  const inactive = isDisabled || loading || showOk;
  const handleClick = (e) => {
    if (inactive) {
      e.preventDefault();
      return;
    }
    onClick?.(e);
  };

  const leading = loading ? (
    <Spinner size={18} />
  ) : (
    <AnimatePresence mode="wait" initial={false}>
      {showOk ? (
        <motion.span
          key="ok"
          initial={reduced ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={spring}
          className="inline-flex"
        >
          <Check size={18} weight="bold" aria-hidden="true" />
        </motion.span>
      ) : (
        Icon && (
          <motion.span key="icon" className="inline-flex" exit={{ opacity: 0 }}>
            <Icon size={18} className="shrink-0" aria-hidden="true" />
          </motion.span>
        )
      )}
    </AnimatePresence>
  );

  const btn = (
    <motion.button
      type={type}
      aria-disabled={inactive || undefined}
      aria-busy={loading || undefined}
      whileTap={inactive || reduced ? undefined : press}
      transition={spring}
      onClick={handleClick}
      className={`inline-flex min-w-0 select-none items-center justify-center gap-2 rounded-[12px] font-inter text-label font-semibold transition-colors
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-bg
        ${isDisabled ? "cursor-not-allowed opacity-45" : loading ? "cursor-progress" : showOk ? "cursor-default" : "cursor-pointer"}
        ${variants[variant] || variants.primary} ${sizes[size]} ${size === "sm" ? "ls-hit" : ""} ${fullWidth ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {leading}
      {children != null && <span className="min-w-0 truncate">{children}</span>}
    </motion.button>
  );

  return isDisabled && reason ? (
    <Tooltip text={reason} className={fullWidth ? "w-full" : ""}>{btn}</Tooltip>
  ) : (
    btn
  );
}
