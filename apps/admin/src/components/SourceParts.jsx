import { Check2 } from "./common";
import { CAPS } from "./SourceBadge";

export function ConnectionDetails({ connection }) {
  const entries = Object.entries(connection || {});
  if (!entries.length) return <p className="text-body text-ink-muted">No extra connection details for this source.</p>;
  return (
    <dl className="divide-y divide-border/70">
      {entries.map(([k, v]) => (
        <div key={k} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:gap-4">
          <dt className="shrink-0 text-label text-ink-muted sm:w-40">{k}</dt>
          <dd className="min-w-0 break-all font-mono text-[13px] text-ink">{String(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function CapabilityMatrix({ info }) {
  const caps = info?.capabilities || {};
  return (
    <ul className="divide-y divide-border/70">
      {CAPS.map((c) => (
        <li key={c.key} className="flex items-start gap-3 py-2.5">
          <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${caps[c.key] ? "bg-success/10" : "bg-tile"}`}><Check2 ok={!!caps[c.key]} size={14} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-body font-semibold text-ink">{c.label}</p>
            <p className="text-caption text-ink-muted">{c.hint}</p>
          </div>
          <span className={`text-label ${caps[c.key] ? "text-success" : "text-ink-muted"}`}>{caps[c.key] ? "Yes" : "No"}</span>
        </li>
      ))}
      <li className="flex items-start gap-3 py-2.5">
        <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${info?.checkoutEnabled ? "bg-success/10" : "bg-warning/10"}`}><Check2 ok={!!info?.checkoutEnabled} size={14} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-body font-semibold text-ink">Checkout</p>
          <p className="text-caption text-ink-muted">{info?.checkoutEnabled ? "Shoppers can place orders." : info?.checkoutDisabledReason || "Shoppers can browse but not order."}</p>
        </div>
        <span className={`text-label ${info?.checkoutEnabled ? "text-success" : "text-warning"}`}>{info?.checkoutEnabled ? "On" : "Off"}</span>
      </li>
    </ul>
  );
}

