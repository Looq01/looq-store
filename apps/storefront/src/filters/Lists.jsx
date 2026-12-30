import { useMemo, useState } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import VirtualList from "../components/VirtualList";
import useMediaQuery from "../hooks/useMediaQuery";
import { cssColour } from "../lib/options";

const rowCls = "flex min-h-9 max-lg:min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-[6px] px-1 text-body text-ink hover:bg-tile";

function SearchField({ value, onChange, label }) {
  return (
    <div className="mb-2 flex h-9 max-lg:h-11 items-center gap-2 rounded-tile border border-border bg-surface px-2.5 focus-within:border-ink">
      <MagnifyingGlass size={14} className="shrink-0 text-ink-muted" aria-hidden="true" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} aria-label={label} className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-muted [&::-webkit-search-cancel-button]:hidden" />
    </div>
  );
}

/** Merge facet values with selected ones that currently have no results, so they can always be unticked. */
function withSelected(options, selected) {
  const have = new Set(options.map((o) => o.value));
  const extra = selected.filter((v) => !have.has(v)).map((v) => ({ value: v, count: 0 }));
  return [...options, ...extra];
}

/** Multi-select checkbox list: counts, zero-count values dimmed + disabled, search when long, "+ more", virtualised when huge. */
export function CheckList({ name, options, selected, onChange, searchable, initial = 8 }) {
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const rowH = useMediaQuery("(min-width: 1024px)") ? 36 : 44; // matches rowCls
  const list = useMemo(() => {
    const merged = withSelected(options, selected);
    const sel = new Set(selected);
    // selected first, then by count (server order kept otherwise)
    return [...merged.filter((o) => sel.has(o.value)), ...merged.filter((o) => !sel.has(o.value))];
  }, [options, selected]);
  const canSearch = searchable ?? list.length > 8;
  const term = q.trim().toLowerCase();
  const filtered = term ? list.filter((o) => String(o.label || o.value).toLowerCase().includes(term)) : list;
  const shown = all || term ? filtered : filtered.slice(0, initial);
  const hidden = filtered.length - shown.length;
  const toggle = (v) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);

  const row = (o) => {
    const on = selected.includes(o.value);
    const off = o.count === 0 && !on;
    return (
      <label className={`${rowCls} ${off ? "cursor-not-allowed opacity-45" : ""}`}>
        <input type="checkbox" checked={on} disabled={off} onChange={() => toggle(o.value)} style={{ accentColor: "var(--ls-ink)" }} className="h-4 w-4 shrink-0 cursor-[inherit] rounded" />
        <span className="min-w-0 flex-1 truncate">{o.label || o.value}</span>
        {o.count != null && <span className="shrink-0 text-caption tabular-nums text-ink-muted">{o.count}</span>}
      </label>
    );
  };

  return (
    <div role="group" aria-label={name}>
      {canSearch && <SearchField value={q} onChange={setQ} label={`Search ${name.toLowerCase()}`} />}
      {all && filtered.length > 40 ? (
        <VirtualList items={filtered} rowHeight={rowH} maxHeight={288} label={name} itemKey={(o) => o.value} renderRow={row} />
      ) : (
        <ul className={all && filtered.length > 12 ? "max-h-72 overflow-y-auto overscroll-contain" : ""}>
          {shown.map((o) => <li key={o.value}>{row(o)}</li>)}
          {filtered.length === 0 && <li className="px-1 py-2 text-caption text-ink-muted">No matches</li>}
        </ul>
      )}
      {!term && hidden > 0 && <button type="button" onClick={() => setAll(true)} className="ls-tap mt-1 rounded-[4px] px-1 text-label font-semibold text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">+ {hidden} more</button>}
      {!term && all && filtered.length > initial && <button type="button" onClick={() => setAll(false)} className="ls-tap mt-1 rounded-[4px] px-1 text-label font-semibold text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">Show less</button>}
    </div>
  );
}

/** One-of list (discount, rating): clicking the active option clears it. */
export function SingleList({ name, options, value, onChange }) {
  return (
    <div role="radiogroup" aria-label={name}>
      {options.map((o) => {
        const on = value === o.value;
        const off = o.count === 0 && !on;
        return (
          <label key={o.value} className={`${rowCls} ${off ? "cursor-not-allowed opacity-45" : ""}`}>
            <input type="radio" name={name} checked={on} disabled={off} readOnly onClick={() => onChange(on ? undefined : o.value)} style={{ accentColor: "var(--ls-ink)" }} className="h-4 w-4 shrink-0 cursor-[inherit]" />
            <span className="min-w-0 flex-1 truncate">{o.label}</span>
            {o.count != null && <span className="shrink-0 text-caption tabular-nums text-ink-muted">{o.count}</span>}
          </label>
        );
      })}
    </div>
  );
}

/** Size / short-value chips. */
export function ChipGrid({ name, options, selected, onChange }) {
  const list = withSelected(options, selected);
  const toggle = (v) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return (
    <div role="group" aria-label={name} className="flex flex-wrap gap-1.5">
      {list.map((o) => {
        const on = selected.includes(o.value);
        const off = o.count === 0 && !on;
        return (
          <button key={o.value} type="button" aria-pressed={on} disabled={off} onClick={() => toggle(o.value)} title={`${o.value} (${o.count})`}
            className={`inline-flex h-9 min-w-10 max-lg:h-11 max-lg:min-w-11 items-center justify-center rounded-tile border px-2.5 text-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 ${on ? "border-ink bg-ink text-bg" : "border-border bg-surface text-ink hover:border-ink"} ${off ? "cursor-not-allowed opacity-40 line-through" : ""}`}>
            {o.value}
          </button>
        );
      })}
    </div>
  );
}

/** Colour swatches for known colour words; unknown colours fall back to a text chip. */
export function Swatches({ name, options, selected, onChange }) {
  const list = withSelected(options, selected);
  const toggle = (v) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return (
    <div role="group" aria-label={name} className="flex flex-wrap gap-2">
      {list.map((o) => {
        const on = selected.includes(o.value);
        const off = o.count === 0 && !on;
        const css = cssColour(o.value);
        if (!css) {
          return (
            <button key={o.value} type="button" aria-pressed={on} disabled={off} onClick={() => toggle(o.value)} className={`inline-flex h-8 max-lg:h-11 items-center rounded-pill border px-3 text-label focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 ${on ? "border-ink bg-ink text-bg" : "border-border bg-surface text-ink hover:border-ink"} ${off ? "cursor-not-allowed opacity-40" : ""}`}>{o.value}</button>
          );
        }
        return (
          <button key={o.value} type="button" aria-pressed={on} aria-label={`${o.value} (${o.count})`} title={`${o.value} (${o.count})`} disabled={off} onClick={() => toggle(o.value)}
            className={`grid h-8 w-8 max-lg:h-11 max-lg:w-11 place-items-center rounded-full ring-offset-2 ring-offset-bg transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${on ? "ring-2 ring-ink" : "hover:ring-2 hover:ring-border"} ${off ? "cursor-not-allowed opacity-35" : ""}`}>
            <span className="block h-6 w-6 rounded-full border border-black/10" style={{ background: css }} />
          </button>
        );
      })}
    </div>
  );
}
