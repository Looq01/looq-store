import { createElement } from "react";

/**
 * Safe text truncation. lines=1 → single-line ellipsis; lines>1 → line clamp.
 * Adds a title attr with the full text (pass `title` to override).
 */
export default function Truncate({ children, lines = 1, as = "span", className = "", title }) {
  const full = title ?? (typeof children === "string" || typeof children === "number" ? String(children) : undefined);
  const clampStyle =
    lines > 1
      ? { display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", overflow: "hidden" }
      : undefined;
  return createElement(
    as,
    {
      title: full,
      style: clampStyle,
      className: `min-w-0 max-w-full ${lines > 1 ? "break-words" : "block truncate"} ${className}`,
    },
    children
  );
}
