import { forwardRef, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { CaretDown, Check, MagnifyingGlass } from "@phosphor-icons/react";
import Popover, { useIsMobile } from "./Popover";
import BottomSheet from "./BottomSheet";

/**
 * Custom listbox select. options: [{value,label,icon?,description?,disabled?}]
 * Keyboard: Up/Down, Home/End, Enter/Space, Esc, type-ahead. Mobile (<640px) renders options in a BottomSheet.
 */
const Select = forwardRef(function Select(
  { value, onChange, options = [], placeholder = "Select…", disabled, error: errorProp, invalid, name, searchable = false, label, id, className = "", sheetOnMobile = true, ...rest },
  ref
) {
  const error = errorProp || invalid;
  const auto = useId();
  const sid = id || auto;
  const listId = `${sid}-list`;
  const triggerRef = useRef(null);
  const searchRef = useRef(null);
  const typeRef = useRef({ buf: "", t: null });
  const mobile = useIsMobile() && sheetOnMobile;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);

  const setRefs = (n) => {
    triggerRef.current = n;
    if (typeof ref === "function") ref(n);
    else if (ref) ref.current = n;
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => String(o.label).toLowerCase().includes(q)) : options;
  }, [options, query]);
  const selected = options.find((o) => o.value === value);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    setQuery("");
    if (refocus) triggerRef.current?.focus();
  }, []);

  const openMenu = () => {
    if (disabled) return;
    const i = visible.findIndex((o) => o.value === value);
    setActive(i >= 0 ? i : firstEnabled(visible, 0, 1));
    setOpen(true);
  };

  const choose = (o) => {
    if (!o || o.disabled) return;
    onChange?.(o.value);
    close();
  };

  // keep active item in view; focus search input when it opens
  useEffect(() => {
    if (!open) return;
    if (searchable && !mobile) requestAnimationFrame(() => searchRef.current?.focus());
  }, [open, searchable, mobile]);
  useEffect(() => {
    if (!open || active < 0) return;
    document.getElementById(`${sid}-opt-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, sid]);

  const onKeyDown = (e) => {
    if (disabled) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openMenu();
      } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && !searchable) {
        openMenu();
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown": e.preventDefault(); setActive((a) => firstEnabled(visible, a + 1, 1)); break;
      case "ArrowUp": e.preventDefault(); setActive((a) => firstEnabled(visible, a - 1, -1)); break;
      case "Home": if (e.target === searchRef.current) return; e.preventDefault(); setActive(firstEnabled(visible, 0, 1)); break;
      case "End": if (e.target === searchRef.current) return; e.preventDefault(); setActive(firstEnabled(visible, visible.length - 1, -1)); break;
      case "Enter": e.preventDefault(); choose(visible[active]); break;
      case " ": if (e.target === searchRef.current) return; e.preventDefault(); choose(visible[active]); break;
      case "Escape": e.preventDefault(); e.stopPropagation(); close(); break;
      case "Tab": close(false); break;
      default:
        if (!searchable && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
          const ta = typeRef.current;
          clearTimeout(ta.t);
          ta.buf += e.key.toLowerCase();
          ta.t = setTimeout(() => { ta.buf = ""; }, 600);
          const start = ta.buf.length === 1 ? active + 1 : active;
          const idx = [...visible.keys()].map((k) => (k + Math.max(start, 0)) % visible.length)
            .find((k) => !visible[k].disabled && String(visible[k].label).toLowerCase().startsWith(ta.buf));
          if (idx !== undefined) setActive(idx);
        }
    }
  };

  const optionList = (inSheet) => (
    <ul
      id={listId}
      role="listbox"
      aria-label={label || placeholder}
      tabIndex={-1}
      className="flex flex-col gap-0.5 p-1.5"
    >
      {visible.length === 0 && <li className="px-3 py-3 text-body text-ink-muted">No matches</li>}
      {visible.map((o, i) => {
        const sel = o.value === value;
        const Icon = o.icon;
        return (
          <li
            key={String(o.value)}
            id={`${sid}-opt-${i}`}
            role="option"
            aria-selected={sel}
            aria-disabled={o.disabled || undefined}
            onMouseMove={() => !inSheet && active !== i && !o.disabled && setActive(i)}
            onClick={() => choose(o)}
            className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded-tile px-3 py-1.5 text-body text-ink
              ${i === active ? "bg-tile" : ""} ${sel ? "font-semibold" : ""} ${o.disabled ? "cursor-not-allowed opacity-45" : ""}`}
          >
            {Icon && <Icon size={18} className="shrink-0 text-ink-muted" aria-hidden="true" />}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">{o.label}</span>
              {o.description && <span className="truncate text-caption font-normal text-ink-muted">{o.description}</span>}
            </span>
            {sel && <Check size={16} weight="bold" className="shrink-0" aria-hidden="true" />}
          </li>
        );
      })}
    </ul>
  );

  const searchBox = searchable && (
    <div className="sticky top-0 z-10 border-b border-border bg-surface p-2">
      <div className="flex h-10 items-center gap-2 rounded-tile border border-border bg-surface px-3 focus-within:border-ink">
        <MagnifyingGlass size={16} className="text-ink-muted" aria-hidden="true" />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0); }}
          onKeyDown={onKeyDown}
          placeholder="Search…"
          aria-label="Filter options"
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${sid}-opt-${active}` : undefined}
          className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-muted"
        />
      </div>
    </div>
  );

  return (
    <div className={`relative w-full font-inter ${className}`}>
      <button
        ref={setRefs}
        id={sid}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && !searchable && active >= 0 ? `${sid}-opt-${active}` : undefined}
        aria-invalid={error ? true : undefined}
        disabled={disabled}
        onClick={() => (open ? close(false) : openMenu())}
        onKeyDown={onKeyDown}
        className={`flex h-12 w-full items-center gap-2 rounded-tile border bg-surface px-4 text-left transition-colors
          hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/80
          ${open ? "border-ink" : error ? "border-danger" : "border-border"} ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
        {...rest}
      >
        {selected?.icon && <selected.icon size={18} className="shrink-0 text-ink-muted" aria-hidden="true" />}
        <span className={`min-w-0 flex-1 truncate text-[16px] ${selected ? "text-ink" : "text-ink-muted"}`}>
          {selected ? selected.label : placeholder}
        </span>
        <CaretDown size={16} className={`shrink-0 text-ink-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {name && <input type="hidden" name={name} value={value ?? ""} />}

      {mobile ? (
        <BottomSheet open={open} onClose={() => close()} title={label || placeholder}>
          {searchBox}
          {optionList(true)}
        </BottomSheet>
      ) : (
        <Popover open={open} onClose={() => close(false)} anchorRef={triggerRef} matchWidth maxHeight={288}>
          {searchBox}
          {optionList(false)}
        </Popover>
      )}
    </div>
  );
});

function firstEnabled(list, from, dir) {
  if (!list.length) return -1;
  let i = from;
  for (let n = 0; n < list.length; n++) {
    i = (i + list.length) % list.length;
    if (!list[i].disabled) return i;
    i += dir;
  }
  return -1;
}

export default Select;
