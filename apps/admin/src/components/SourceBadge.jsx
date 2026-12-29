import { useRef, useState } from "react";
import { Popover } from "@looq-store/shared/ui";
import { CaretDown } from "@phosphor-icons/react";
import { Check2 } from "./common";

export const CAPS = [
  { key: "read", label: "Read", hint: "Catalogue is read from the source" },
  { key: "write", label: "Write", hint: "Orders & stock movements are written back" },
  { key: "realtime", label: "Realtime", hint: "External edits show up live" },
  { key: "catalogEdit", label: "Catalog edit", hint: "Products can be edited from this admin" },
];

/** green = writable, amber = read-only, red = catalogue not live */
export function sourceHealth(info) {
  if (!info) return { tone: "neutral", dot: "bg-border", text: "Connecting…" };
  if (!info.catalogLive) return { tone: "danger", dot: "bg-danger", text: "Catalogue not live — required columns missing" };
  if (!info.capabilities?.write) return { tone: "warning", dot: "bg-warning", text: "Read-only — checkout is off" };
  return { tone: "success", dot: "bg-success", text: "Connected — orders are written back" };
}

export function CapabilityChips({ capabilities, className = "" }) {
  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {CAPS.map((c) => {
        const on = !!capabilities?.[c.key];
        return (
          <span key={c.key} title={c.hint} className={`inline-flex items-center gap-1 rounded-pill border px-2.5 py-0.5 text-caption font-medium ${on ? "border-success/30 bg-success/10 text-success" : "border-border bg-tile text-ink-muted"}`}>
            <Check2 ok={on} size={12} /> {c.label}
          </span>
        );
      })}
    </div>
  );
}

/** "Connected: {label}" tag with a status dot; click for capability details. `static` = no popover. */
export default function SourceBadge({ info, size = "md", interactive = true, className = "" }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const h = sourceHealth(info);
  const big = size === "lg";
  const body = (
    <>
      <span className="relative grid place-items-center" aria-hidden="true">
        <span className={`h-2.5 w-2.5 rounded-full ${h.dot}`} />
        {h.tone === "success" && <span className="absolute h-2.5 w-2.5 animate-ping rounded-full bg-success/40 motion-reduce:hidden" />}
      </span>
      <span className="min-w-0 truncate">
        <span className="hidden text-ink-muted sm:inline">Connected: </span>
        <span className="font-semibold">{info?.label || "…"}</span>
      </span>
      {interactive && <CaretDown size={12} className={`shrink-0 text-ink-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />}
    </>
  );
  const cls = `inline-flex max-w-full items-center gap-2 rounded-pill border border-border bg-surface ${big ? "px-4 py-2 text-body" : "h-9 px-3 text-label"} text-ink ${className}`;
  if (!interactive) return <span className={cls} title={h.text}>{body}</span>;
  return (
    <>
      <button ref={ref} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)} title={h.text}
        className={`ls-hit ${cls} transition-colors hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink`}>
        {body}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref} align="start" className="w-[300px] max-w-[calc(100vw-16px)] p-4">
        <p className="text-label font-semibold text-ink">{info?.label}</p>
        <p className="mt-0.5 text-caption text-ink-muted">{h.text}</p>
        <CapabilityChips capabilities={info?.capabilities} className="mt-3" />
        <ul className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3">
          {CAPS.map((c) => (
            <li key={c.key} className="flex items-start gap-2 text-caption text-ink-muted">
              <span className="mt-0.5"><Check2 ok={!!info?.capabilities?.[c.key]} size={13} /></span>
              <span><span className="font-medium text-ink">{c.label}</span> — {c.hint}</span>
            </li>
          ))}
        </ul>
        {info && !info.checkoutEnabled && info.checkoutDisabledReason && (
          <p className="mt-3 rounded-tile bg-warning/10 px-3 py-2 text-caption text-ink">{info.checkoutDisabledReason}</p>
        )}
      </Popover>
    </>
  );
}
