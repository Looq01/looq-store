import { Link } from "react-router-dom";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { pageHref } from "../lib/filters";

const LINK = "inline-flex h-9 max-lg:h-11 items-center gap-1.5 rounded-pill border border-border bg-surface px-4 text-label text-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink";

/**
 * Previous / next links of a paginated listing, with the words and addresses of pager() in worker/html.js. Real links, so a
 * crawler can walk the set both ways. `top`: the way back, above a list that starts past page 1.
 */
export default function Pager({ path, page, pages, top = false, className = "" }) {
  if (pages < 2) return null;
  return (
    <nav aria-label={top ? "Earlier products" : "Pagination"} className={`flex flex-wrap items-center gap-3 ${top ? "" : "justify-center"} ${className}`}>
      {page > 1 && <Link to={pageHref(path, page - 1)} rel="prev" className={LINK}><CaretLeft size={16} aria-hidden="true" />Previous page</Link>}
      <span className="text-label text-ink-muted">Page {page} of {pages}</span>
      {!top && page < pages && <Link to={pageHref(path, page + 1)} rel="next" className={LINK}>Next page<CaretRight size={16} aria-hidden="true" /></Link>}
    </nav>
  );
}
