import { useId, useMemo, useState } from "react";
import { Eye, EyeSlash } from "@phosphor-icons/react";
import { Input } from "@looq-store/shared/ui";

/** Rules shown live under the field. Only `minLength` is a hard rule (it mirrors what the server enforces). */
export function passwordChecks(pw, minLength = 8) {
  return [
    { id: "len", label: `At least ${minLength} characters`, ok: pw.length >= minLength, required: true },
    { id: "case", label: "Upper and lower case letters", ok: /[a-z]/.test(pw) && /[A-Z]/.test(pw) },
    { id: "num", label: "A number", ok: /\d/.test(pw) },
    { id: "sym", label: "A symbol", ok: /[^A-Za-z0-9]/.test(pw) },
  ];
}

const LEVELS = [
  { label: "Too short", bar: "bg-danger", w: 1 },
  { label: "Weak", bar: "bg-danger", w: 1 },
  { label: "Fair", bar: "bg-warning", w: 2 },
  { label: "Good", bar: "bg-success", w: 3 },
  { label: "Strong", bar: "bg-success", w: 4 },
];

export function passwordScore(pw, minLength = 8) {
  if (!pw || pw.length < minLength) return 0;
  const bonus = passwordChecks(pw, minLength).filter((x) => !x.required && x.ok).length;
  const long = pw.length >= Math.max(12, minLength + 4) ? 1 : 0;
  return Math.min(4, 1 + Math.min(bonus, 2) + long);
}

/** Password input with show/hide toggle and (optionally) a live strength meter + rule checklist. */
export default function PasswordField({ label = "Password", value, onChange, error, minLength = 8, meter = false, autoComplete = "current-password", ...rest }) {
  const [show, setShow] = useState(false);
  const id = useId();
  const checks = useMemo(() => passwordChecks(value, minLength), [value, minLength]);
  const lvl = LEVELS[passwordScore(value, minLength)];
  return (
    <div>
      <Input
        label={label}
        type={show ? "text" : "password"}
        value={value}
        onChange={onChange}
        error={error}
        autoComplete={autoComplete}
        aria-describedby={meter ? `${id}-rules` : undefined}
        suffix={
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="relative grid h-8 w-8 shrink-0 place-items-center after:absolute after:-inset-1.5 after:content-['']  rounded-pill text-ink-muted hover:bg-tile hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
            {show ? <EyeSlash size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        }
        {...rest}
      />
      {meter && (
        <div id={`${id}-rules`} className="mt-2">
          <div className="flex items-center gap-2" aria-live="polite">
            <div className="flex flex-1 gap-1" aria-hidden="true">
              {[1, 2, 3, 4].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-pill transition-colors ${value && i <= lvl.w ? lvl.bar : "bg-border"}`} />)}
            </div>
            <span className="w-16 text-right text-caption text-ink-muted">{value ? lvl.label : ""}</span>
          </div>
          <ul className="mt-2 grid grid-cols-1 gap-x-4 gap-y-0.5 sm:grid-cols-2">
            {checks.map((c) => (
              <li key={c.id} className={`flex items-center gap-1.5 text-caption ${c.ok ? "text-success" : "text-ink-muted"}`}>
                <span aria-hidden="true">{c.ok ? "✓" : "○"}</span>
                <span>{c.label}{!c.required ? " (recommended)" : ""}<span className="sr-only">{c.ok ? ", done" : ", not yet"}</span></span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
