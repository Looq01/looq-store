import { useLayoutEffect, useRef } from "react";
import { Textarea } from "@looq-store/shared/ui";

/** Textarea plus placeholder chips that insert `{{key}}` at the cursor. */
export default function TemplateField({ label, value, onChange, placeholders, rows = 6, maxLength = 1000, hint, error }) {
  const ref = useRef(null);
  const pending = useRef(null);
  useLayoutEffect(() => {
    if (pending.current != null && ref.current) {
      ref.current.focus();
      ref.current.setSelectionRange(pending.current, pending.current);
      pending.current = null;
    }
  }, [value]);
  const insert = (key) => {
    const el = ref.current;
    const s = el ? el.selectionStart : value.length;
    const e = el ? el.selectionEnd : value.length;
    const txt = `{{${key}}}`;
    const next = value.slice(0, s) + txt + value.slice(e);
    if (next.length > maxLength) return;
    pending.current = s + txt.length;
    onChange(next);
  };
  return (
    <div className="flex flex-col gap-2">
      <Textarea ref={ref} label={label} value={value} onChange={(e) => onChange(e.target.value)} rows={rows} maxRows={14} maxLength={maxLength} hint={hint} error={error} />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Insert placeholder into ${label}`}>
        {placeholders.map((p) => (
          <button key={p.key} type="button" onClick={() => insert(p.key)} title={p.label}
            className="inline-flex h-7 items-center rounded-pill border border-border bg-surface px-2.5 font-mono text-[12px] text-ink outline-none transition-colors hover:bg-tile focus-visible:ring-2 focus-visible:ring-ink">
            {`{{${p.key}}}`}
          </button>
        ))}
      </div>
    </div>
  );
}
