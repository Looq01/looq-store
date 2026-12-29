import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MagnifyingGlass, Sparkle, X } from "@phosphor-icons/react";
import { Spinner } from "@looq-store/shared/ui";
import StoreImg from "./StoreImg";
import { api } from "../lib/api";
import useDebounced from "../hooks/useDebounced";
import { useStore } from "../store/StoreProvider";
import { exampleBudget } from "../lib/format";
import { openAssistant } from "../assistant/store";


/** Search with live suggestions. Keyboard: ↑/↓ move, Enter opens, Esc closes. */
export default function SearchBox({ autoFocus = false, onDone, className = "", inputClassName = "" }) {
  const navigate = useNavigate();
  const { money, source } = useStore();
  const aiExample = `gifts under ${money(exampleBudget(source.currency))} for dad`;
  const id = useId();
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [busy, setBusy] = useState(false);
  const wrap = useRef(null);
  const term = useDebounced(q.trim(), 200);

  useEffect(() => {
    if (term.length < 2) { setItems([]); setBusy(false); return undefined; }
    const ctrl = new AbortController();
    setBusy(true);
    api.suggest(term, { signal: ctrl.signal })
      .then((r) => { setItems(r?.items || []); setActive(-1); setBusy(false); })
      .catch((e) => { if (e?.name !== "AbortError") { setItems([]); setBusy(false); } });
    return () => ctrl.abort();
  }, [term]);

  useEffect(() => {
    const onDown = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  const finish = () => { setOpen(false); setQ(""); setItems([]); onDone?.(); };
  const ask = (text) => { openAssistant(text); finish(); };
  const empty = q.trim() === "";
  const aiAt = empty ? 0 : items.length; // the "Ask AI" row is the last option
  const submit = () => {
    const t = q.trim();
    if (active === aiAt) { ask(empty ? aiExample : t); return; }
    if (active >= 0 && items[active]) { navigate(`/product/${encodeURIComponent(items[active].handle)}`); finish(); return; }
    if (!t) return;
    navigate(`/search?q=${encodeURIComponent(t)}`);
    finish();
  };
  const onKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => (a + 1) % (aiAt + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? aiAt : a - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); submit(); }
    else if (e.key === "Escape") { if (open) { e.stopPropagation(); setOpen(false); } else onDone?.(); }
  };

  const showList = open && (term.length >= 2 || empty);
  const listId = `${id}-list`;
  return (
    <div ref={wrap} className={`relative ${className}`} role="search">
      <div className="flex h-11 items-center gap-2 rounded-pill border border-border bg-tile px-4 transition-colors focus-within:border-ink focus-within:bg-surface focus-within:ring-2 focus-within:ring-ink/80 focus-within:ring-offset-2 focus-within:ring-offset-bg">
        <MagnifyingGlass size={18} className="shrink-0 text-ink-muted" aria-hidden="true" />
        <input
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
          aria-label="Search products"
          autoFocus={autoFocus}
          autoComplete="off"
          value={q}
          placeholder="Search products"
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          className={`min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-muted [&::-webkit-search-cancel-button]:hidden ${inputClassName}`}
        />
        {busy ? <Spinner size={16} /> : q && (
          <button type="button" aria-label="Clear search" onClick={() => { setQ(""); setItems([]); }} className="grid h-6 w-6 place-items-center rounded-pill text-ink-muted hover:bg-border">
            <X size={12} weight="bold" aria-hidden="true" />
          </button>
        )}
      </div>
      {showList && (
        <ul id={listId} role="listbox" aria-label="Suggestions" className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 max-h-[70vh] overflow-y-auto rounded-card border border-border bg-surface p-1.5 shadow-float">
          {!empty && items.length === 0 && !busy && <li className="px-3 py-3 text-body text-ink-muted">No matches for “{term}”</li>}
          {!empty && items.map((p, i) => (
            <li
              key={p.id}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => { navigate(`/product/${encodeURIComponent(p.handle)}`); finish(); }}
              className={`flex cursor-pointer items-center gap-3 rounded-tile p-2 ${i === active ? "bg-tile" : ""}`}
            >
              <span className="block h-12 w-10 shrink-0 overflow-hidden rounded-[6px]"><StoreImg src={p.images?.[0]} alt="" ratio={null} maxWidth={48} sizes="40px" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body text-ink">{p.title}</span>
                <span className="block text-caption font-semibold text-ink-muted">{money(p.price, p.currency)}</span>
              </span>
            </li>
          ))}
          {!empty && items.length > 0 && (
            <li role="presentation">
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={submit} className="mt-1 w-full rounded-tile px-3 py-2 text-left text-label font-semibold text-accent hover:bg-tile">
                See all results for “{term}”
              </button>
            </li>
          )}
          <li
            id={`${id}-opt-${aiAt}`}
            role="option"
            aria-selected={active === aiAt}
            onMouseMove={() => setActive(aiAt)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => ask(empty ? aiExample : q.trim())}
            className={`mt-1 flex cursor-pointer items-center gap-3 rounded-tile p-2 ${active === aiAt ? "bg-tile" : ""}`}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-pill bg-ink text-bg" aria-hidden="true"><Sparkle size={16} weight="fill" /></span>
            <span className="min-w-0 flex-1 truncate text-body text-ink">{empty ? <>Ask AI — try “{aiExample}”</> : <>Ask AI: “{q.trim()}”</>}</span>
          </li>
        </ul>
      )}
    </div>
  );
}
