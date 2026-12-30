import { useId } from "react";
import { Check } from "@phosphor-icons/react";
import { available } from "../lib/format";
import { choose, colourOption, cssColour, hasOptions, isColourName, isSizeName, valueStock } from "../lib/options";

export function OptionChip({ label, selected, disabled, onClick, hint }) {
  return (
    <span className="inline-flex flex-col items-center">
      <button
        type="button"
        aria-pressed={selected}
        aria-disabled={disabled || undefined}
        disabled={disabled}
        onClick={onClick}
        className={`relative inline-flex h-11 min-w-[3rem] items-center justify-center overflow-hidden rounded-tile border px-4 text-label font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2
          ${selected ? "border-ink bg-ink text-bg" : "border-border bg-surface text-ink hover:border-ink"}
          ${disabled ? "cursor-not-allowed border-dashed text-ink-muted opacity-50 hover:border-border" : ""}`}
      >
        {label}
        {disabled && <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top_right,transparent_calc(50%-0.5px),currentColor_calc(50%-0.5px),currentColor_calc(50%+0.5px),transparent_calc(50%+0.5px))] opacity-40" />}
        {disabled && <span className="sr-only"> (unavailable)</span>}
      </button>
      {hint !== undefined && <span className="mt-1 h-3 text-[10px] font-semibold leading-3 text-warning">{hint}</span>}
    </span>
  );
}

function Swatch({ label, selected, disabled, onClick }) {
  const colour = cssColour(label);
  if (!colour) return <OptionChip label={label} selected={selected} disabled={disabled} onClick={onClick} />;
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${label}${disabled ? " (unavailable)" : ""}`}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`ls-tap relative grid h-9 w-9 place-items-center rounded-pill border-2 p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2
        ${selected ? "border-ink" : "border-transparent hover:border-ink/40"} ${disabled ? "cursor-not-allowed opacity-40" : ""}`}
    >
      <span className="grid h-full w-full place-items-center rounded-pill shadow-[inset_0_0_0_1px_rgba(0,0,0,0.12)]" style={{ background: colour }}>
        {selected && <Check size={14} weight="bold" aria-hidden="true" className={colour.toLowerCase() === "#ffffff" || colour === "#f3efe3" || colour === "#f3ecd8" ? "text-ink" : "text-white"} />}
      </span>
      {disabled && <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-pill bg-[linear-gradient(to_top_right,transparent_calc(50%-1px),rgba(17,17,17,0.55)_calc(50%-1px),rgba(17,17,17,0.55)_calc(50%+1px),transparent_calc(50%+1px))]" />}
    </button>
  );
}

/**
 * Option pickers: "Colour" as swatches, "Size" as chips with "N left" hints, anything else as chips.
 * `sel` is the current selection object (see lib/options), `onSelect(next)` receives the new one.
 */
export default function ProductOptions({ product, sel, onSelect, className = "" }) {
  const uid = useId();
  if (!hasOptions(product)) {
    if (product.variants.length <= 1) return null;
    return (
      <fieldset className={`min-w-0 ${className}`}>
        <legend className="mb-2 text-label font-semibold text-ink">Option</legend>
        <div className="flex flex-wrap gap-2">
          {product.variants.map((v) => <OptionChip key={v.id} label={v.label} selected={sel.__variant === v.id} disabled={!available(v)} onClick={() => onSelect({ __variant: v.id })} />)}
        </div>
      </fieldset>
    );
  }
  const colour = colourOption(product);
  // colours first, then the rest, so the colour is chosen before the size shows its stock
  const ordered = [...product.options].sort((a, b) => Number(isColourName(b.name)) - Number(isColourName(a.name)));
  return (
    <div className={`space-y-5 ${className}`}>
      {ordered.map((o) => (
        <fieldset key={`${uid}-${o.name}`} className="min-w-0">
          <legend className="mb-2 text-label text-ink"><span className="font-semibold">{o.name}:</span> <span className="text-ink-muted">{sel[o.name]}</span></legend>
          <div className={`flex flex-wrap ${isColourName(o.name) ? "gap-2.5" : "gap-x-2 gap-y-1"}`}>
            {o.values.map((val) => {
              const st = valueStock(product, sel, o.name, val);
              const pick = () => onSelect(choose(product, sel, o.name, val));
              if (colour && o.name === colour.name) return <Swatch key={val} label={val} selected={sel[o.name] === val} disabled={!st.available} onClick={pick} />;
              const size = isSizeName(o.name);
              const hint = size ? (st.available && st.left !== null && st.left <= 5 ? `${st.left} left` : "") : undefined;
              return <OptionChip key={val} label={val} selected={sel[o.name] === val} disabled={!st.available} hint={hint} onClick={pick} />;
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
