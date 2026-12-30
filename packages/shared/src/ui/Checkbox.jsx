import { useId } from "react";
import { Check, Minus } from "@phosphor-icons/react";

/** Custom-drawn checkbox (native input kept for a11y, visually hidden). */
export default function Checkbox({ checked, indeterminate = false, onChange, label, description, disabled, className = "", id, name, ...rest }) {
  const auto = useId();
  const cid = id || auto;
  const on = checked || indeterminate;
  return (
    <label htmlFor={cid} className={`group inline-flex items-start gap-3 font-inter ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${className}`}>
      <span className="relative mt-0.5 grid h-5 w-5 shrink-0 place-items-center">
        <input
          id={cid}
          name={name}
          type="checkbox"
          checked={!!checked}
          disabled={disabled}
          onChange={(e) => onChange?.(e.target.checked, e)}
          className="ls-check peer absolute inset-0 m-0 h-full w-full cursor-[inherit] opacity-0"
          {...rest}
        />
        <span
          aria-hidden="true"
          className={`grid h-5 w-5 place-items-center rounded-[6px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ink/80 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg
            ${on ? "border-primary bg-primary text-primary-ink" : "border-border bg-surface group-hover:border-ink/50"}`}
        >
          {indeterminate ? <Minus size={12} weight="bold" /> : checked ? <Check size={12} weight="bold" /> : null}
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
