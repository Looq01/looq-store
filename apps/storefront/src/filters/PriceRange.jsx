import { useEffect, useMemo, useState } from "react";

const niceStep = (range) => { const s = 10 ** Math.floor(Math.log10(Math.max(range, 1) / 100)); return Math.max(1, s); };

/** Dual-handle price slider (two native range inputs) + number boxes + preset buckets. Commits are debounced. */
export default function PriceRange({ bounds, min, max, buckets = [], onChange, money }) {
  const lo0 = Math.floor(bounds?.min ?? 0);
  const hi0 = Math.ceil(bounds?.max ?? 0);
  const step = useMemo(() => niceStep(hi0 - lo0), [lo0, hi0]);
  const [lo, setLo] = useState(min ?? lo0);
  const [hi, setHi] = useState(max ?? hi0);
  useEffect(() => { setLo(min ?? lo0); setHi(max ?? hi0); }, [min, max, lo0, hi0]);

  const commit = (a, b) => onChange({ minPrice: a <= lo0 ? undefined : a, maxPrice: b >= hi0 ? undefined : b });
  const hasRange = hi0 > lo0;
  const pct = (v) => (hasRange ? ((v - lo0) / (hi0 - lo0)) * 100 : 0);

  const setLow = (v) => { const n = Math.max(lo0, Math.min(v, hi - step)); setLo(n); commit(n, hi); };
  const setHigh = (v) => { const n = Math.min(hi0, Math.max(v, lo + step)); setHi(n); commit(lo, n); };

  const bucketOn = (b) => min === b.from && (max === b.to || (max === undefined && b.to >= hi0));
  return (
    <div>
      {hasRange && (
        <>
          <div className="ls-range mx-1" style={{ "--ls-lo": `${pct(lo)}%`, "--ls-hi": `${pct(hi)}%` }}>
            <div className="ls-range-track" aria-hidden="true"><div className="ls-range-fill" style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }} /></div>
            <input type="range" aria-label="Minimum price" min={lo0} max={hi0} step={step} value={lo} onChange={(e) => setLow(Number(e.target.value))} style={{ zIndex: lo > (lo0 + hi0) / 2 ? 5 : 3 }} />
            <input type="range" aria-label="Maximum price" min={lo0} max={hi0} step={step} value={hi} onChange={(e) => setHigh(Number(e.target.value))} style={{ zIndex: 4 }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-label tabular-nums text-ink" aria-live="polite">
            <span>{money(lo)}</span>
            <span className="text-ink-muted">to</span>
            <span>{money(hi)}{hi >= hi0 ? "+" : ""}</span>
          </div>
        </>
      )}
      {buckets.length > 0 && (
        <ul className="mt-3 space-y-0.5">
          {buckets.filter((b) => b.count > 0 || bucketOn(b)).slice(0, 8).map((b) => (
            <li key={`${b.from}-${b.to}`}>
              <label className="flex min-h-9 max-lg:min-h-11 cursor-pointer items-center gap-2.5 rounded-[6px] px-1 text-body text-ink hover:bg-tile">
                <input type="radio" name="price-bucket" readOnly checked={bucketOn(b)} onClick={() => (bucketOn(b) ? onChange({ minPrice: undefined, maxPrice: undefined }) : onChange({ minPrice: b.from, maxPrice: b.to }))} style={{ accentColor: "var(--ls-ink)" }} className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{money(b.from)} – {money(b.to)}</span>
                <span className="shrink-0 text-caption tabular-nums text-ink-muted">{b.count}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Used before facets arrive: plain min/max boxes. Every keystroke updates the (draft) filters, so Apply always sees what was typed. */
export function PriceBoxes({ min, max, onChange }) {
  const val = (v) => (v === "" ? undefined : Math.max(0, Number(v)));
  const cls = "h-10 max-lg:h-11 min-w-0 flex-1 rounded-tile border border-border bg-surface px-3 text-[15px] text-ink outline-none focus:border-ink";
  return (
    <div className="flex items-center gap-2">
      <input className={cls} aria-label="Minimum price" type="number" inputMode="numeric" min="0" placeholder="Min" value={min ?? ""} onChange={(e) => onChange({ minPrice: val(e.target.value) })} />
      <span className="text-ink-muted" aria-hidden="true">–</span>
      <input className={cls} aria-label="Maximum price" type="number" inputMode="numeric" min="0" placeholder="Max" value={max ?? ""} onChange={(e) => onChange({ maxPrice: val(e.target.value) })} />
    </div>
  );
}
