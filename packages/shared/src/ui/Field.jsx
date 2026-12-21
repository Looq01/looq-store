import { cloneElement, isValidElement, useId } from "react";

/**
 * Label + control + hint/error wrapper. Pass a single control child; it receives
 * id, aria-invalid and aria-describedby via cloneElement (or use the render-prop form `{(p) => <X {...p} />}`).
 */
export default function Field({ label, hint, error, required, className = "", children, htmlFor }) {
  const auto = useId();
  const id = htmlFor || auto;
  const msgId = `${id}-msg`;
  const props = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error || hint ? msgId : undefined,
    "aria-required": required || undefined,
    invalid: error ? true : undefined,
  };
  let body = children;
  if (typeof children === "function") body = children(props);
  else if (isValidElement(children) && typeof children.type !== "string") body = cloneElement(children, props);
  return (
    <div className={`flex w-full flex-col gap-1.5 font-inter ${className}`}>
      {label && (
        <label htmlFor={id} className="text-label text-ink">
          {label}
          {required && <span className="ml-0.5 text-danger" aria-hidden="true">*</span>}
        </label>
      )}
      {body}
      {(error || hint) && (
        <p id={msgId} role={error ? "alert" : undefined} className={`text-caption ${error ? "text-danger" : "text-ink-muted"}`}>
          {error || hint}
        </p>
      )}
    </div>
  );
}
