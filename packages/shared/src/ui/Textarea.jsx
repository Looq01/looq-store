import { forwardRef, useId, useLayoutEffect, useRef } from "react";

/** Auto-growing textarea styled like Input. `maxLength` shows a counter. */
const Textarea = forwardRef(function Textarea(
  { label, hint, error: errorProp, invalid, disabled, rows = 3, maxRows = 10, maxLength, value, className = "", id, onChange, ...rest },
  ref
) {
  const error = errorProp || invalid;
  const auto = useId();
  const tid = id || auto;
  const msgId = `${tid}-msg`;
  const inner = useRef(null);
  const setRef = (n) => {
    inner.current = n;
    if (typeof ref === "function") ref(n);
    else if (ref) ref.current = n;
  };
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    el.style.height = "auto";
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 22;
    el.style.height = `${Math.min(el.scrollHeight, lh * maxRows + 24)}px`;
  }, [value, maxRows]);
  const len = typeof value === "string" ? value.length : 0;
  const describe = errorProp || hint ? msgId : undefined;
  return (
    <div className={`flex w-full flex-col gap-1.5 font-inter ${className}`}>
      {label && <label htmlFor={tid} className="text-label text-ink">{label}</label>}
      <div
        className={`rounded-tile border bg-surface px-4 py-3 transition-colors hover:border-ink/40 focus-within:border-ink focus-within:ring-2 focus-within:ring-ink/80
          ${error ? "border-danger" : "border-border"} ${disabled ? "opacity-50" : ""}`}
      >
        <textarea
          ref={setRef}
          id={tid}
          rows={rows}
          value={value}
          maxLength={maxLength}
          disabled={disabled}
          onChange={onChange}
          aria-invalid={error ? true : undefined}
          aria-describedby={describe}
          className="block w-full resize-none bg-transparent text-[16px] leading-[1.4rem] text-ink outline-none placeholder:text-ink-muted"
          {...rest}
        />
      </div>
      {(errorProp || hint || maxLength) && (
        <div className="flex items-start justify-between gap-3">
          <p id={msgId} role={errorProp ? "alert" : undefined} className={`text-caption ${errorProp ? "text-danger" : "text-ink-muted"}`}>
            {errorProp || hint}
          </p>
          {maxLength && <span className="ml-auto shrink-0 text-caption text-ink-muted" aria-live="off">{len}/{maxLength}</span>}
        </div>
      )}
    </div>
  );
});
export default Textarea;
