import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretLeft, CaretRight, Check, Copy, Info, Warning, WarningCircle, X, CheckCircle } from "@phosphor-icons/react";
import { Button, IconButton, Img, SkeletonBlock, toast } from "@looq-store/shared/ui";
import { copyText } from "../lib/util";

const EASE = [0.22, 1, 0.36, 1];

/* ---------- layout bits ---------- */
export function PageHeader({ title, description, actions, className = "" }) {
  return (
    <div className={`mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between ${className}`}>
      <div className="min-w-0">
        <h1 className="text-display text-ink">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-body text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, description, action, children, className = "", bodyClassName = "p-5", as: Tag = "section" }) {
  return (
    <Tag className={`rounded-card border border-border bg-surface ${className}`}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="text-[1.0625rem] font-semibold leading-6 text-ink">{title}</h2>}
            {description && <p className="mt-0.5 text-label font-normal text-ink-muted">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </Tag>
  );
}

const NOTICE_TONES = {
  info: { cls: "border-border bg-tile text-ink", Icon: Info, icon: "text-ink-muted" },
  warning: { cls: "border-warning/30 bg-warning/10 text-ink", Icon: Warning, icon: "text-warning" },
  error: { cls: "border-danger/30 bg-danger/10 text-ink", Icon: WarningCircle, icon: "text-danger" },
  success: { cls: "border-success/30 bg-success/10 text-ink", Icon: CheckCircle, icon: "text-success" },
};
export function Notice({ tone = "info", title, children, action, className = "" }) {
  const t = NOTICE_TONES[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-3 rounded-card border px-4 py-3 ${t.cls} ${className}`}>
      <t.Icon size={20} weight="fill" className={`mt-0.5 shrink-0 ${t.icon}`} aria-hidden="true" />
      {/* The action drops under the text on phones, where beside it the text got two words a line. */}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:gap-3">
        <div className="w-full min-w-0 text-body sm:w-auto sm:flex-1">
          {title && <p className="font-semibold">{title}</p>}
          <div className={title ? "text-ink-muted" : ""}>{children}</div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}

/** An API error in plain words, with the status code underneath in small text. */
export function ErrorText({ error, fallback = "Something went wrong.", className = "" }) {
  const raw = error?.message || "";
  // lib/api.js falls back to "Request failed (500)" when the server sends no message of its own
  const generic = /^Request failed \((\d+)\)$/.exec(raw);
  const status = error?.status || Number(generic?.[1]) || 0;
  let message = raw || fallback;
  if (generic) {
    message = status >= 500 ? "Something went wrong on our side. Please wait a minute and try again."
      : status === 404 ? "We couldn't find what you were looking for."
      : "That didn't work. Please try again.";
  }
  return (
    <div className={className}>
      <p className="text-body text-ink-muted">{message}</p>
      {status > 0 && <p className="mt-1 text-caption text-ink-muted">Error code {status}</p>}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = "Couldn't load this" }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-card bg-danger/10 text-danger" aria-hidden="true">
        <WarningCircle size={28} />
      </span>
      <h3 className="text-title text-ink">{title}</h3>
      <ErrorText error={error} className="max-w-sm" />
      {onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

const PILL = {
  neutral: "bg-tile text-ink-muted",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-danger/10 text-danger",
  ink: "bg-ink text-bg",
  accent: "bg-accent-soft text-accent-strong",
};
export function Pill({ tone = "neutral", children, className = "" }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-pill px-2.5 py-0.5 text-caption font-medium ${PILL[tone]} ${className}`}>{children}</span>;
}

const STATUS_TONE = {
  active: "success", draft: "warning", archived: "neutral",
  pending: "warning", awaiting_payment: "warning", paid: "success", processing: "accent", shipped: "accent", delivered: "success", cancelled: "danger", refunded: "neutral",
  unpaid: "warning", failed: "danger",
};
export function StatusPill({ status }) {
  return <Pill tone={STATUS_TONE[status] || "neutral"}><span className="capitalize">{String(status || "").replace(/_/g, " ")}</span></Pill>;
}

export function CopyButton({ text, label = "Copy", size = "sm", variant = "secondary", className = "" }) {
  const [ok, setOk] = useState(false);
  return (
    <Button
      size={size}
      variant={variant}
      icon={Copy}
      success={ok}
      onSuccessDone={() => setOk(false)}
      className={className}
      onClick={async () => {
        if (await copyText(text)) setOk(true);
        else toast.error("Couldn't copy — select the text and copy manually.");
      }}
    >
      {label}
    </Button>
  );
}

export function CodeBlock({ code, label }) {
  return (
    <div className="overflow-hidden rounded-tile border border-border bg-tile">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-1.5">
        <span className="text-caption font-medium text-ink-muted">{label || ".env"}</span>
        <CopyButton text={code} label="Copy" variant="ghost" />
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[12.5px] leading-5 text-ink">{code}</pre>
    </div>
  );
}

/* ---------- form helpers ---------- */
export function MiniInput({ className = "", ...rest }) {
  return (
    <input
      className={`ls-field h-9 w-full min-w-0 rounded-tile border border-border bg-surface px-2.5 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-muted
        hover:border-ink/40 focus:border-ink focus:ring-2 focus:ring-ink/20 read-only:bg-tile/60 disabled:cursor-not-allowed disabled:bg-tile disabled:opacity-70 ${className}`}
      {...rest}
    />
  );
}

export function Segmented({ value, onChange, options, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-pill border border-border bg-tile p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`ls-hit h-8 rounded-pill px-3.5 text-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink
            ${value === o.value ? "bg-surface text-ink shadow-sm" : "text-ink-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- tables (desktop) that become stacked cards (mobile) ---------- */
export function DataTable({ columns, rows, rowKey, onRowClick, mobileCard }) {
  const reduced = useReducedMotion();
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border">
              {columns.map((c) => (
                <th key={c.key} scope="col" className={`px-4 py-3 text-caption font-medium uppercase tracking-wide text-ink-muted ${c.align === "right" ? "text-right" : ""} ${c.className || ""}`}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <motion.tr
                key={rowKey(r)}
                initial={reduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: EASE, delay: reduced ? 0 : Math.min(i, 12) * 0.02 }}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={onRowClick ? () => onRowClick(r) : undefined}
                onKeyDown={onRowClick ? (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onRowClick(r)) : undefined}
                className={`border-b border-border/70 last:border-0 ${onRowClick ? "cursor-pointer transition-colors hover:bg-tile/70 focus-visible:bg-tile focus-visible:outline-none" : ""}`}
              >
                {columns.map((c) => (
                  <td key={c.key} className={`px-4 py-3 align-middle text-body text-ink ${c.align === "right" ? "text-right tabular-nums" : ""} ${c.className || ""}`}>
                    {c.render(r)}
                  </td>
                ))}
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col gap-2 p-3 md:hidden">
        {rows.map((r, i) => {
          // A card is only a button when the row opens something. Otherwise it can hold its own controls
          // (role select, switch), which a button, disabled or not, must never wrap.
          const Row = onRowClick ? "button" : "div";
          return (
          <motion.li
            key={rowKey(r)}
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: EASE, delay: reduced ? 0 : Math.min(i, 10) * 0.03 }}
          >
            <Row
              {...(onRowClick ? { type: "button", onClick: () => onRowClick(r) } : {})}
              className={`w-full rounded-card border border-border bg-surface p-3 text-left ${onRowClick ? "transition-colors hover:bg-tile/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink" : ""}`}
            >
              {mobileCard(r)}
            </Row>
          </motion.li>
          );
        })}
      </ul>
    </>
  );
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-3 p-4">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <SkeletonBlock className="h-12 w-12 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <SkeletonBlock className="h-3 w-1/2" rounded="rounded-pill" />
            <SkeletonBlock className="h-3 w-1/4" rounded="rounded-pill" />
          </div>
          <SkeletonBlock className="hidden h-3 w-16 sm:block" rounded="rounded-pill" />
        </div>
      ))}
    </div>
  );
}

export function Pagination({ page, limit, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (total <= limit) return total ? <p className="px-4 py-3 text-caption text-ink-muted">{total} result{total === 1 ? "" : "s"}</p> : null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
      <p className="text-caption text-ink-muted">{from}–{to} of {total}</p>
      <div className="flex items-center gap-1">
        <IconButton icon={CaretLeft} label="Previous page" size="sm" variant="solid" disabled={page <= 1} onClick={() => onPage(page - 1)} />
        <span className="min-w-[4.5rem] text-center text-label text-ink">Page {page} / {pages}</span>
        <IconButton icon={CaretRight} label="Next page" size="sm" variant="solid" disabled={page >= pages} onClick={() => onPage(page + 1)} />
      </div>
    </nav>
  );
}

/* ---------- side drawer ---------- */
let drawerLocks = 0;
export function Drawer({ open, onClose, title, subtitle, children, footer, width = "max-w-3xl", dismissable = true }) {
  const reduced = useReducedMotion();
  const ref = useRef(null);
  const titleId = useId();
  const prev = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    prev.current = document.activeElement;
    drawerLocks += 1;
    if (drawerLocks === 1) document.documentElement.style.overflow = "hidden";
    const t = setTimeout(() => ref.current?.focus(), 40);
    const onKey = (e) => {
      if (e.key === "Escape" && dismissable && !document.querySelector('[role="dialog"][aria-modal="true"]:not([data-drawer])')) onClose?.();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      drawerLocks -= 1;
      if (drawerLocks === 0) document.documentElement.style.overflow = "";
      prev.current?.focus?.();
    };
  }, [open, onClose, dismissable]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[900] flex justify-end transition-[right] duration-300" style={{ right: "var(--ai-w, 0px)" }}>
          <motion.div
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.2 }}
            onClick={dismissable ? onClose : undefined}
            aria-hidden="true"
          />
          <motion.aside
            ref={ref}
            data-drawer
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={{ x: reduced ? 0 : "100%", opacity: reduced ? 0 : 1 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: reduced ? 0 : "100%", opacity: reduced ? 0 : 1 }}
            transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 38 }}
            className={`relative flex h-full w-full ${width} flex-col bg-surface font-inter text-ink shadow-float outline-none sm:rounded-l-sheet`}
          >
            <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <h2 id={titleId} className="truncate text-title">{title}</h2>
                {subtitle && <div className="mt-0.5 text-label font-normal text-ink-muted">{subtitle}</div>}
              </div>
              {dismissable && <IconButton icon={X} label="Close" size="sm" onClick={onClose} className="-mr-1.5" />}
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
            {footer && <footer className="shrink-0 border-t border-border bg-surface px-5 py-3 sm:px-6" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>{footer}</footer>}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

/* ---------- misc ---------- */
export function Check2({ ok, size = 16 }) {
  return ok ? <Check size={size} weight="bold" className="text-success" aria-label="Yes" /> : <X size={size} weight="bold" className="text-ink-muted" aria-label="No" />;
}

export function Stagger({ children, className = "", as = "div" }) {
  const reduced = useReducedMotion();
  const M = motion[as];
  return (
    <M className={className} initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: reduced ? 0 : 0.05 } } }}>
      {children}
    </M>
  );
}
export function StaggerItem({ children, className = "" }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={{ hidden: reduced ? { opacity: 1 } : { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: reduced ? 0 : 0.3, ease: EASE } } }}
    >
      {children}
    </motion.div>
  );
}

export function PageFallback() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-4">
      <SkeletonBlock className="h-8 w-48" rounded="rounded-pill" />
      <SkeletonBlock className="h-32 w-full" rounded="rounded-card" />
      <SkeletonBlock className="h-64 w-full" rounded="rounded-card" />
    </div>
  );
}

export function Thumb({ src, alt = "", size = "h-12 w-12", className = "" }) {
  return (
    <div className={`${size} shrink-0 overflow-hidden rounded-tile border border-border/70 bg-tile ${className}`}>
      <Img src={src} alt={alt} ratio={null} />
    </div>
  );
}

/* ---------- compact form controls (dense editors) ---------- */
/** Label + control + optional hint/error. */
export function Labeled({ label, hint, error, className = "", children, htmlFor }) {
  const auto = useId();
  const id = htmlFor || auto;
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      {label && <label htmlFor={id} className="text-caption font-medium text-ink">{label}</label>}
      {typeof children === "function" ? children(id) : children}
      {(error || hint) && <p role={error ? "alert" : undefined} className={`text-caption ${error ? "text-danger" : "text-ink-muted"}`}>{error || hint}</p>}
    </div>
  );
}

/** Native select styled like MiniInput (fast and accessible in dense forms). options: [{value,label}] */
export function MiniSelect({ value, onChange, options, className = "", ...rest }) {
  return (
    <select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className={`ls-field h-9 w-full min-w-0 cursor-pointer rounded-tile border border-border bg-surface px-2 text-[14px] text-ink outline-none transition-colors hover:border-ink/40 focus:border-ink focus:ring-2 focus:ring-ink/20 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      {...rest}
    >
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function MiniTextarea({ className = "", rows = 3, ...rest }) {
  return (
    <textarea
      rows={rows}
      className={`w-full min-w-0 resize-y rounded-tile border border-border bg-surface px-2.5 py-2 text-[14px] leading-5 text-ink outline-none transition-colors placeholder:text-ink-muted hover:border-ink/40 focus:border-ink focus:ring-2 focus:ring-ink/20 ${className}`}
      {...rest}
    />
  );
}

/** Animated tab list. tabs: [{id,label,icon?,badge?}] */
export function Tabs({ tabs, value, onChange, label = "Sections", layoutId = "tabs-ind", className = "" }) {
  const refs = useRef({});
  const onKey = (e) => {
    const i = tabs.findIndex((t) => t.id === value);
    let n = -1;
    if (e.key === "ArrowRight") n = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = tabs.length - 1;
    if (n < 0) return;
    e.preventDefault();
    onChange(tabs[n].id);
    refs.current[tabs[n].id]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKey} className={`no-scrollbar flex gap-1 overflow-x-auto border-b border-border ${className}`}>
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            ref={(n) => { refs.current[t.id] = n; }}
            role="tab"
            type="button"
            id={`tab-${t.id}`}
            aria-selected={on}
            aria-controls={`panel-${t.id}`}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={`relative flex h-11 shrink-0 items-center gap-2 px-3.5 text-label outline-none transition-colors focus-visible:bg-tile ${on ? "text-ink" : "text-ink-muted hover:text-ink"}`}
          >
            {t.icon && <t.icon size={18} weight={on ? "fill" : "regular"} aria-hidden="true" />}
            {t.label}
            {t.badge ? <span className="rounded-pill bg-danger/10 px-1.5 text-caption font-semibold text-danger">{t.badge}</span> : null}
            {on && <motion.span layoutId={layoutId} transition={{ type: "spring", stiffness: 420, damping: 36 }} className="absolute inset-x-2 -bottom-px h-[3px] rounded-t-pill bg-ink" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

/** Height-animated disclosure. */
export function Collapsible({ title, children, defaultOpen = false, icon: Icon, className = "" }) {
  const [open, setOpen] = useState(defaultOpen);
  const reduced = useReducedMotion();
  const id = useId();
  return (
    <div className={`rounded-card border border-border bg-surface ${className}`}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 rounded-card px-5 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ink">
        {Icon && <Icon size={20} className="text-ink-muted" aria-hidden="true" />}
        <span className="flex-1 text-[1.0625rem] font-semibold text-ink">{title}</span>
        <CaretRight size={16} className={`text-ink-muted transition-transform duration-200 ${open ? "rotate-90" : ""}`} aria-hidden="true" />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={id} initial={reduced ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduced ? 0 : 0.25, ease: EASE }} className="overflow-hidden">
            <div className="border-t border-border px-5 py-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
