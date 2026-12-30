import { useId } from "react";

/** Custom switch (role="switch"). Ink when on. */
export default function Switch({ checked, onChange, label, description, disabled, className = "", id, ...rest }) {
  const auto = useId();
  const sid = id || auto;
  return (
    <div className={`flex items-center justify-between gap-4 font-inter ${className}`}>
      {(label || description) && (
        <label htmlFor={sid} className={`flex min-w-0 flex-col ${disabled ? "opacity-50" : "cursor-pointer"}`}>
          {label && <span className="text-body text-ink">{label}</span>}
          {description && <span className="text-caption text-ink-muted">{description}</span>}
        </label>
      )}
      <button
        id={sid}
        type="button"
        role="switch"
        aria-checked={!!checked}
        disabled={disabled}
        onClick={(e) => onChange?.(!checked, e)}
        className={`ls-hit relative h-6 w-11 shrink-0 rounded-pill transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/80 focus-visible:ring-offset-2 focus-visible:ring-offset-bg
          ${checked ? "bg-primary" : "bg-border"} ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
        {...rest}
      >
        <span
          aria-hidden="true"
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-transform duration-200 ease-ls-out ${checked ? "translate-x-5" : "translate-x-0"}`}
        />
      </button>
    </div>
  );
}
