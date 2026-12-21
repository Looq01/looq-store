import { CircleNotch } from "@phosphor-icons/react";

/** Inline spinner. Inherits currentColor. Decorative unless `label` is given. */
export default function Spinner({ size = 18, label, className = "" }) {
  return (
    <CircleNotch
      size={size}
      className={`animate-spin shrink-0 motion-reduce:animate-none ${className}`}
      aria-hidden={label ? undefined : "true"}
      aria-label={label}
      role={label ? "status" : undefined}
    />
  );
}
