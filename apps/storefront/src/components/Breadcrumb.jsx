import { Link } from "react-router-dom";
import { CaretRight } from "@phosphor-icons/react";

/** `items`: [{ to?, label }]; the last one is the current page. */
export default function Breadcrumb({ items, className = "" }) {
  return (
    <nav aria-label="Breadcrumb" className={`text-caption text-ink-muted ${className}`}>
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1">
              {i > 0 && <CaretRight size={10} aria-hidden="true" className="shrink-0" />}
              {last || !c.to ? <span className="truncate text-ink" aria-current={last ? "page" : undefined}>{c.label}</span> : <Link to={c.to} className="-my-3 truncate rounded-[3px] py-3 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">{c.label}</Link>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
