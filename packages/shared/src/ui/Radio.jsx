import { createContext, useContext, useId, useRef } from "react";

const Ctx = createContext(null);

/** Radio group with roving arrow-key navigation. options optional: [{value,label,description,disabled}] or pass <Radio> children. */
export function RadioGroup({ value, onChange, name, label, options, orientation = "vertical", disabled, className = "", children }) {
  const auto = useId();
  const ref = useRef(null);
  const onKeyDown = (e) => {
    const keys = ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"];
    if (!keys.includes(e.key)) return;
    const els = [...ref.current.querySelectorAll('input[type="radio"]:not(:disabled)')];
    const i = els.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const next = els[(i + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1) + els.length) % els.length];
    next.focus();
    next.click();
  };
  return (
    <Ctx.Provider value={{ value, onChange, name: name || auto, disabled }}>
      <div
        ref={ref}
        role="radiogroup"
        aria-label={label}
        onKeyDown={onKeyDown}
        className={`flex ${orientation === "horizontal" ? "flex-row flex-wrap gap-x-6 gap-y-3" : "flex-col gap-3"} ${className}`}
      >
        {options ? options.map((o) => <Radio key={o.value} {...o} />) : children}
      </div>
    </Ctx.Provider>
  );
}

export function Radio({ value, label, description, disabled, className = "" }) {
  const g = useContext(Ctx) || {};
  const id = useId();
  const checked = g.value === value;
  const dis = disabled || g.disabled;
  return (
    <label htmlFor={id} className={`group inline-flex items-start gap-3 font-inter ${dis ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${className}`}>
      <span className="relative mt-0.5 grid h-5 w-5 shrink-0 place-items-center">
        <input
          id={id}
          type="radio"
          name={g.name}
          checked={checked}
          disabled={dis}
          tabIndex={checked || g.value == null || g.value === "" ? 0 : -1}
          onChange={() => g.onChange?.(value)}
          className="peer absolute inset-0 m-0 h-full w-full cursor-[inherit] opacity-0"
        />
        <span
          aria-hidden="true"
          className={`grid h-5 w-5 place-items-center rounded-full border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ink/80 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg
            ${checked ? "border-ink" : "border-border group-hover:border-ink/50"} bg-surface`}
        >
          <span className={`h-2.5 w-2.5 rounded-full bg-ink transition-transform ${checked ? "scale-100" : "scale-0"}`} />
        </span>
      </span>
      {(label || description) && (
        <span className="flex min-w-0 flex-col">
          {label && <span className="text-body text-ink">{label}</span>}
          {description && <span className="text-caption text-ink-muted">{description}</span>}
        </span>
      )}
    </label>
  );
}
export default Radio;
