import { forwardRef, useId } from "react";

/**
 * Text field with label, hint, error (aria-invalid + described-by), optional leading adornment.
 * States: default / focus ring / error (danger border + message) / disabled.
 */
const Input = forwardRef(function Input(
  { label, hint, error, prefix, suffix, disabled, className = "", id, ...rest },
  ref
) {
  const auto = useId();
  const inputId = id || auto;
  const msgId = `${inputId}-msg`;
  return (
    <div className={`flex w-full flex-col gap-1.5 font-inter ${className}`}>
      {label && (
        <label htmlFor={inputId} className="text-label text-ink">
          {label}
        </label>
      )}
      <div
        className={`flex h-12 items-center gap-2 rounded-tile border bg-surface px-4 transition-colors
          focus-within:ring-2 focus-within:ring-ink focus-within:ring-offset-2 focus-within:ring-offset-bg
          ${error ? "border-danger" : "border-border"} ${disabled ? "opacity-50" : ""}`}
      >
        {prefix && <span className="shrink-0 text-body text-ink-muted">{prefix}</span>}
        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? msgId : undefined}
          className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-muted"
          {...rest}
        />
        {suffix}
      </div>
      {(error || hint) && (
        <p id={msgId} role={error ? "alert" : undefined} className={`text-caption ${error ? "text-danger" : "text-ink-muted"}`}>
          {error || hint}
        </p>
      )}
    </div>
  );
});
export default Input;
