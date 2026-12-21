import { useMemo, useState } from "react";
import { Check } from "@phosphor-icons/react";
import { Button } from "@looq-store/shared/ui";
import { qrMatrix, qrPath } from "../../lib/qr";
import { CopyButton } from "../common";

/** QR code rendered as one inline SVG path (generated in the browser, nothing is sent anywhere). */
export function QrCode({ text, size = 176, label = "QR code" }) {
  const m = useMemo(() => qrMatrix(text), [text]);
  if (!m) return null;
  const n = m.length + 8;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${n} ${n}`} width={size} height={size} shapeRendering="crispEdges" className="rounded-tile border border-border bg-white">
      <rect width={n} height={n} fill="#fff" />
      <path d={qrPath(m, 4)} fill="#000" />
    </svg>
  );
}

/** A secret the server returns exactly once. */
export function OneTimeSecret({ title, value, onDone, note = "Copy it now. For your security it is shown only once and can't be shown again." }) {
  return (
    <div role="status" className="rounded-card border border-warning/40 bg-warning/10 p-4">
      <p className="text-label font-semibold text-ink">{title}</p>
      <p className="mt-0.5 text-caption text-ink-muted">{note}</p>
      <code className="mt-3 block break-all rounded-tile border border-border bg-surface px-3 py-2 font-mono text-[13px] text-ink select-all">{value}</code>
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyButton text={value} label="Copy" />
        <Button size="sm" variant="ghost" icon={Check} onClick={onDone}>I have saved it</Button>
      </div>
    </div>
  );
}

/** Two-step delete: first click asks, second confirms. */
export function ConfirmButton({ label = "Delete", confirmLabel = "Yes, delete", onConfirm, busy, size = "sm" }) {
  const [ask, setAsk] = useState(false);
  if (!ask) return <Button size={size} variant="ghost" onClick={() => setAsk(true)}>{label}</Button>;
  return (
    <span className="inline-flex items-center gap-1">
      <Button size={size} variant="danger" loading={busy} onClick={async () => { await onConfirm(); setAsk(false); }}>{confirmLabel}</Button>
      <Button size={size} variant="ghost" disabled={busy} onClick={() => setAsk(false)}>Keep</Button>
    </span>
  );
}
