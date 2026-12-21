import { forwardRef, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CheckCircle, WarningCircle, Warning, Info, X } from "@phosphor-icons/react";
import { useToasts, dismissToast } from "./toast";
import { spring } from "./tokens";

const MAX_VISIBLE = 3;
const META = {
  success: { Icon: CheckCircle, tone: "text-success", bar: "bg-success", role: "status" },
  error: { Icon: WarningCircle, tone: "text-danger", bar: "bg-danger", role: "alert" },
  warning: { Icon: Warning, tone: "text-warning", bar: "bg-warning", role: "alert" },
  info: { Icon: Info, tone: "text-ink", bar: "bg-ink", role: "status" },
};

function go(navigate, href) {
  if (/^https?:\/\//.test(href)) window.open(href, "_blank", "noopener");
  else navigate(href);
}

/**
 * ToastCard behaviour:
 *  - auto-dismiss after `duration` with a shrinking progress bar; hover/focus pauses both
 *  - drag sideways (>80px or fast flick) to dismiss
 *  - toast with href/onClick is clickable (navigates, then dismisses); action button handles its own click
 */
const ToastCard = forwardRef(function ToastCard({ t, mobile }, ref) {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const left = useRef(t.duration);
  const startedAt = useRef(0);
  const timer = useRef();
  const { Icon, tone, bar, role } = META[t.type] || META.info;
  const clickable = !!(t.href || t.onClick);

  useEffect(() => {
    left.current = t.duration; // restart when a repeated toast bumps rev
  }, [t.rev, t.duration]);

  useEffect(() => {
    if (!t.duration || paused) return undefined;
    startedAt.current = Date.now();
    timer.current = setTimeout(() => dismissToast(t.id), left.current);
    return () => {
      clearTimeout(timer.current);
      left.current = Math.max(0, left.current - (Date.now() - startedAt.current));
    };
  }, [paused, t.id, t.rev, t.duration]);

  const open = () => {
    if (t.onClick) t.onClick();
    else if (t.href) go(navigate, t.href);
    dismissToast(t.id);
  };
  const runAction = (e) => {
    e.stopPropagation();
    const a = t.action;
    if (a.onClick) a.onClick();
    if (a.href) go(navigate, a.href);
    else if (!a.onClick && t.href) go(navigate, t.href); // label-only action = open the toast target
    dismissToast(t.id);
  };

  return (
    <motion.div
      ref={ref}
      layout
      role={role}
      tabIndex={clickable ? 0 : undefined}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: mobile ? 24 : -16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
      transition={spring}
      drag={reduced ? false : "x"}
      dragSnapToOrigin
      dragElastic={0.5}
      dragConstraints={{ left: 0, right: 0 }}
      onDragStart={() => setPaused(true)}
      onDragEnd={(_, info) => {
        if (Math.abs(info.offset.x) > 80 || Math.abs(info.velocity.x) > 500) dismissToast(t.id);
        else setPaused(false);
      }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onClick={clickable ? open : undefined}
      onKeyDown={clickable ? (e) => e.key === "Enter" && open() : undefined}
      className={`pointer-events-auto relative w-full touch-pan-y overflow-hidden rounded-card border border-border bg-surface font-inter text-ink shadow-float
        ${clickable ? "cursor-pointer hover:bg-tile/60" : ""} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink`}
    >
      <div className="flex items-start gap-3 p-3.5 pr-2.5">
        <Icon size={22} weight="fill" className={`mt-0.5 shrink-0 ${tone}`} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          {t.title && <p className="truncate text-label">{t.title}</p>}
          <p className={`text-body line-clamp-3 break-words ${t.title ? "text-ink-muted" : ""}`}>{t.message}</p>
          {t.action && (
            <button
              type="button"
              onClick={runAction}
              className="mt-2 rounded-pill bg-ink px-3.5 py-1.5 text-label text-bg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              {t.action.label}
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={(e) => {
            e.stopPropagation();
            dismissToast(t.id);
          }}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-pill text-ink-muted transition-colors hover:bg-tile hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {t.duration > 0 && (
        <span
          key={`${t.id}-${t.rev}`}
          aria-hidden="true"
          className={`ls-toast-bar absolute inset-x-0 bottom-0 h-[3px] origin-left ${bar}`}
          style={{ animationDuration: `${t.duration}ms`, animationPlayState: paused ? "paused" : "running" }}
        />
      )}
    </motion.div>
  );
});

/** Mount once inside <Router>. Desktop: top-right stack. Mobile: bottom, above the floating nav. */
export default function Toaster() {
  const all = useToasts();
  const visible = all.slice(-MAX_VISIBLE);
  const [mobile, setMobile] = useState(() => typeof window !== "undefined" && window.innerWidth < 640);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const on = () => setMobile(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  // newest nearest the screen edge: top stack = newest first, bottom stack = newest last
  const ordered = mobile ? visible : [...visible].reverse();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-[10001] flex flex-col items-stretch gap-2 px-3
        bottom-[calc(env(safe-area-inset-bottom)+88px)] sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-4 sm:w-[380px] sm:px-0"
    >
      <AnimatePresence initial={false} mode="popLayout">
        {ordered.map((t) => (
          <ToastCard key={t.id} t={t} mobile={mobile} />
        ))}
      </AnimatePresence>
    </div>
  );
}
