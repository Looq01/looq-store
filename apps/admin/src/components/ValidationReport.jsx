import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowsClockwise, CaretDown, CheckCircle, WarningCircle, Warning } from "@phosphor-icons/react";
import { Button, Chip } from "@looq-store/shared/ui";
import { CopyButton, Notice } from "./common";
import { fmtNum } from "../lib/util";

const PAGE = 100;

export const issueRef = (i) =>
  [i.sheet && `Sheet '${i.sheet}'`, i.row != null && `row ${i.row}`, i.column && `column ${i.column}`].filter(Boolean).join(" · ");

export function reportToText(r) {
  const lines = [
    `Looq validation report (${r.source})`,
    `Products: ${r.productCount} · Variants: ${r.variantCount} · Rows: ${r.rowCount}`,
    `Live: ${r.live ? "yes" : "NO"} · OK: ${r.ok ? "yes" : "no"}`,
  ];
  if (r.missingRequired?.length) lines.push(`Missing required columns: ${r.missingRequired.join(", ")}`);
  if (r.unknownColumns?.length) lines.push(`Unknown columns (ignored): ${r.unknownColumns.join(", ")}`);
  (r.issues || []).forEach((i) => lines.push(`[${i.severity.toUpperCase()}] ${issueRef(i) || "-"} — ${i.message} (${i.code})`));
  return lines.join("\n");
}

function Tile({ label, value, tone }) {
  const color = tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : "text-ink";
  return (
    <div className="rounded-tile bg-tile px-3 py-2.5">
      <p className="text-caption text-ink-muted">{label}</p>
      <p className={`text-title tabular-nums ${color}`}>{fmtNum(value)}</p>
    </div>
  );
}

/** Reused by the wizard, the Source page and Import. Pure presentational. */
export default function ValidationReport({ report, onRevalidate, revalidating = false, title = "Validation report", collapsible = true, defaultOpen = true, className = "" }) {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(defaultOpen);
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(PAGE);

  const issues = report?.issues || [];
  const errors = useMemo(() => issues.filter((i) => i.severity === "error"), [issues]);
  const warnings = useMemo(() => issues.filter((i) => i.severity === "warning"), [issues]);

  if (!report) {
    return (
      <div className={`rounded-card border border-dashed border-border p-6 text-center ${className}`}>
        <p className="text-body text-ink-muted">No validation has run yet.</p>
        {onRevalidate && <Button className="mt-3" variant="secondary" icon={ArrowsClockwise} loading={revalidating} onClick={onRevalidate}>Validate now</Button>}
      </div>
    );
  }

  const clean = report.live && issues.length === 0 && !report.missingRequired?.length;
  const shown = (filter === "error" ? errors : filter === "warning" ? warnings : [...errors, ...warnings]);

  return (
    <section className={`overflow-hidden rounded-card border border-border bg-surface ${className}`} aria-label={title}>
      {/* Phones: title on its own row, actions under it. Wider: one row, wrapping before the title gets squeezed. */}
      <header className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center">
        <button
          type="button"
          onClick={() => collapsible && setOpen((o) => !o)}
          aria-expanded={open}
          className="flex min-h-11 min-w-0 items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink sm:min-w-[13rem] sm:flex-1 lg:min-h-0"
        >
          {report.live ? (
            <CheckCircle size={22} weight="fill" className={`shrink-0 ${issues.length ? "text-warning" : "text-success"}`} aria-hidden="true" />
          ) : (
            <WarningCircle size={22} weight="fill" className="shrink-0 text-danger" aria-hidden="true" />
          )}
          <span className="truncate text-[1.0625rem] font-semibold text-ink">{title}</span>
          {collapsible && <CaretDown size={14} className={`shrink-0 text-ink-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />}
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton text={reportToText(report)} label="Copy report" />
          {onRevalidate && <Button size="sm" variant="secondary" icon={ArrowsClockwise} loading={revalidating} onClick={onRevalidate}>Re-validate</Button>}
        </div>
      </header>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-4 border-t border-border p-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <Tile label="Products" value={report.productCount} />
                <Tile label="Variants" value={report.variantCount} />
                <Tile label="Rows read" value={report.rowCount} />
                <Tile label="Errors" value={errors.length} tone={errors.length ? "danger" : undefined} />
                <Tile label="Warnings" value={warnings.length} tone={warnings.length ? "warning" : undefined} />
              </div>

              {clean && (
                <Notice tone="success" title={`All good — ${fmtNum(report.productCount)} product${report.productCount === 1 ? "" : "s"} ready`}>
                  Every required column is present and every row passed.
                </Notice>
              )}
              {!report.live && (
                <Notice tone="error" title="Catalogue is not live yet">
                  Required columns are missing, so the storefront shows an empty catalogue until you add them.
                </Notice>
              )}

              {report.missingRequired?.length > 0 && (
                <div>
                  <p className="mb-1.5 text-label text-ink">Missing required columns</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {report.missingRequired.map((c) => (
                      <li key={c} className="rounded-pill bg-danger/10 px-2.5 py-1 font-mono text-caption font-medium text-danger">{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              {report.unknownColumns?.length > 0 && (
                <div>
                  <p className="mb-1.5 text-label text-ink">Unknown columns <span className="font-normal text-ink-muted">— ignored, safe to keep</span></p>
                  <ul className="flex flex-wrap gap-1.5">
                    {report.unknownColumns.map((c) => (
                      <li key={c} className="rounded-pill bg-tile px-2.5 py-1 font-mono text-caption text-ink-muted">{c}</li>
                    ))}
                  </ul>
                </div>
              )}

              {issues.length > 0 && (
                <div>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <p className="mr-1 text-label text-ink">Issues</p>
                    <Chip label="All" count={issues.length} selected={filter === "all"} onClick={() => { setFilter("all"); setLimit(PAGE); }} />
                    <Chip label="Errors" count={errors.length} selected={filter === "error"} onClick={() => { setFilter("error"); setLimit(PAGE); }} />
                    <Chip label="Warnings" count={warnings.length} selected={filter === "warning"} onClick={() => { setFilter("warning"); setLimit(PAGE); }} />
                  </div>
                  <ul className="overflow-hidden rounded-tile border border-border">
                    {shown.slice(0, limit).map((i, n) => (
                      <li key={n} className="flex flex-col gap-1 border-b border-border/70 px-3 py-2.5 last:border-0 sm:flex-row sm:items-start sm:gap-3">
                        <span className="flex shrink-0 items-center gap-1.5 sm:w-24">
                          {i.severity === "error"
                            ? <WarningCircle size={16} weight="fill" className="text-danger" aria-hidden="true" />
                            : <Warning size={16} weight="fill" className="text-warning" aria-hidden="true" />}
                          <span className={`text-caption font-semibold capitalize ${i.severity === "error" ? "text-danger" : "text-warning"}`}>{i.severity}</span>
                        </span>
                        <div className="min-w-0 flex-1">
                          {issueRef(i) && <p className="break-words font-mono text-[12px] text-ink-muted">{issueRef(i)}</p>}
                          <p className="break-words text-body text-ink">{i.message}</p>
                        </div>
                        <code className="hidden shrink-0 rounded bg-tile px-1.5 py-0.5 text-[11px] text-ink-muted lg:block">{i.code}</code>
                      </li>
                    ))}
                    {shown.length === 0 && <li className="px-3 py-4 text-center text-body text-ink-muted">Nothing in this filter.</li>}
                  </ul>
                  {shown.length > limit && (
                    <div className="mt-2 flex justify-center">
                      <Button size="sm" variant="ghost" onClick={() => setLimit((l) => l + PAGE)}>Show {Math.min(PAGE, shown.length - limit)} more ({shown.length - limit} hidden)</Button>
                    </div>
                  )}
                </div>
              )}

              {report.columnsFound?.length > 0 && (
                <details className="group text-caption text-ink-muted">
                  <summary className="cursor-pointer select-none text-label text-ink">Columns found ({report.columnsFound.length})</summary>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {report.columnsFound.map((c) => <li key={c} className="rounded-pill border border-border px-2.5 py-0.5 font-mono">{c}</li>)}
                  </ul>
                </details>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
