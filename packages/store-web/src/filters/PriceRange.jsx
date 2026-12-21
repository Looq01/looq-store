import { useEffect, useMemo, useState } from "react";
import useDebouncedCallback from "../hooks/useDebouncedCallback";

const niceStep = (range) => { const s = 10 ** Math.floor(Math.log10(Math.max(range, 1) / 100)); return Math.max(1, s); };

/** Dual-handle price slider (two native range inputs) + number boxes + preset buckets. Commits are debounced. */
export default function PriceRange({ bounds, min, max, buckets = [], onChange, money }) {
  const lo0 = Math.floor(bounds?.min ?? 0);
  const hi0 = Math.ceil(bounds?.max ?? 0);
  const step = useMemo(() => niceStep(hi0 - lo0), [lo0, hi0]);
  const [lo, setLo] = useState(min ?? lo0);
  const [hi, setHi] = useState(max ?? hi0);
  useEffect(() => { setLo(min ?? lo0); setHi(max ?? hi0); }, [min, max, lo0, hi0]);

  const commit = useDebouncedCallback((a, b) => onChange({ minPrice: a <= lo0 ? undefined : a, maxPrice: b >= hi0 ? undefined : b }), 350);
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
              <label className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-[6px] px-1 text-body text-ink hover:bg-tile">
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

/** Used when facets are unavailable: plain min/max boxes. */
export function PriceBoxes({ min, max, onChange }) {
  const [a, setA] = useState(min ?? "");
  const [b, setB] = useState(max ?? "");
  useEffect(() => { setA(min ?? ""); setB(max ?? ""); }, [min, max]);
  const go = () => onChange({ minPrice: a === "" ? undefined : Math.max(0, Number(a)), maxPrice: b === "" ? undefined : Math.max(0, Number(b)) });
  const cls = "h-10 min-w-0 flex-1 rounded-tile border border-border bg-surface px-3 text-[15px] text-ink outline-none focus:border-ink";
  return (
    <form onSubmit={(e) => { e.preventDefault(); go(); }} className="flex items-center gap-2">
      <input className={cls} aria-label="Minimum price" type="number" inputMode="numeric" min="0" placeholder="Min" value={a} onChange={(e) => setA(e.target.value)} onBlur={go} />
      <span className="text-ink-muted" aria-hidden="true">–</span>
      <input className={cls} aria-label="Maximum price" type="number" inputMode="numeric" min="0" placeholder="Max" value={b} onChange={(e) => setB(e.target.value)} onBlur={go} />
      <button type="submit" className="sr-only">Apply price</button>
    </form>
  );
}
