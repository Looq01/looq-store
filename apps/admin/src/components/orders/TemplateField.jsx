import { useLayoutEffect, useRef } from "react";
import { Plus } from "@phosphor-icons/react";
import { Textarea } from "@looq-store/shared/ui";
import { fromFriendly, friendlyToken, toFriendly } from "../../lib/orderModes";

/**
 * Free-text message editor in plain words. Details the shop fills in read as [Customer name] and are added with the
 * buttons below; they are stored as {{customer_name}} so the storefront keeps working.
 */
export default function TemplateField({ label, value, onChange, placeholders, rows = 6, maxLength = 1000, hint, error }) {
  const ref = useRef(null);
  const pending = useRef(null);
  const shown = toFriendly(value);
  useLayoutEffect(() => {
    if (pending.current != null && ref.current) {
      ref.current.focus();
      ref.current.setSelectionRange(pending.current, pending.current);
      pending.current = null;
    }
  }, [value]);
  const insert = (key) => {
    const el = ref.current;
    const s = el ? el.selectionStart : shown.length;
    const e = el ? el.selectionEnd : shown.length;
    const txt = friendlyToken(key);
    const next = shown.slice(0, s) + txt + shown.slice(e);
    if (next.length > maxLength) return;
    pending.current = s + txt.length;
    onChange(fromFriendly(next));
  };
  return (
    <div className="flex flex-col gap-2">
      <Textarea ref={ref} label={label} value={shown} onChange={(e) => onChange(fromFriendly(e.target.value))} rows={rows} maxRows={14} maxLength={maxLength} hint={hint} error={error} />
      <p className="text-caption text-ink-muted">Tap to add a detail where your cursor is. Words in [brackets] are swapped for the real details when someone orders.</p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Add a detail to ${label}`}>
        {placeholders.map((p) => (
          <button key={p.key} type="button" onClick={() => insert(p.key)}
            className="inline-flex h-8 items-center gap-1 rounded-pill border border-border bg-surface px-3 text-label text-ink outline-none transition-colors hover:bg-tile focus-visible:ring-2 focus-visible:ring-ink">
            <Plus size={12} weight="bold" aria-hidden="true" /> {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
