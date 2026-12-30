import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CaretLeft, MagnifyingGlass } from "@phosphor-icons/react";
import { api } from "../lib/api";
import VirtualList from "../components/VirtualList";
import useDebounced from "../hooks/useDebounced";
import useMediaQuery from "../hooks/useMediaQuery";

const linkCls = "flex h-9 max-lg:h-11 w-full items-center gap-2 rounded-[6px] px-1 text-body hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink";

/**
 * Category navigation: ancestors (breadcrumb), the current category and its direct children with counts.
 * Long child lists are virtualised and get a search box that queries the whole tree (/api/categories/search).
 */
export default function CategoryFacet({ items: kids = [], breadcrumb = [], current, currentName, href, onNavigate }) {
  const [q, setQ] = useState("");
  const term = useDebounced(q.trim(), 250);
  const [res, setRes] = useState(null); // null = not searching
  const [busy, setBusy] = useState(false);
  const big = kids.length > 12;
  const rowH = useMediaQuery("(min-width: 1024px)") ? 36 : 44; // matches linkCls

  useEffect(() => {
    if (term.length < 2) { setRes(null); setBusy(false); return undefined; }
    const c = new AbortController();
    setBusy(true);
    api.categorySearch(term, 30, { signal: c.signal })
      .then((r) => { setRes(r?.items || []); setBusy(false); })
      .catch((e) => { if (e?.name !== "AbortError") { setRes([]); setBusy(false); } });
    return () => c.abort();
  }, [term]);

  const row = (c) => (
    <Link to={href(c.handle)} onClick={onNavigate} className={`${linkCls} text-ink`}>
      <span className="min-w-0 flex-1 truncate">{c.name}{c.path?.length > 1 ? <span className="ml-1 text-caption text-ink-muted">in {c.path.slice(0, -1).join(" › ")}</span> : null}</span>
      {c.count != null && <span className="shrink-0 text-caption tabular-nums text-ink-muted">{c.count}</span>}
    </Link>
  );

  const parent = breadcrumb.length > 1 ? breadcrumb[breadcrumb.length - 2] : null;
  return (
    <nav aria-label="Categories">
      {current ? (
        <>
          <Link to={parent ? href(parent.handle) : "/shop"} onClick={onNavigate} className={`${linkCls} text-ink-muted`}>
            <CaretLeft size={12} weight="bold" aria-hidden="true" /> <span className="truncate">{parent ? parent.name : "All products"}</span>
          </Link>
          <p className="flex h-9 items-center px-1 text-body font-semibold text-ink" aria-current="page"><span className="truncate">{currentName}</span></p>
        </>
      ) : null}
      {big && (
        <div className="my-2 flex h-9 max-lg:h-11 items-center gap-2 rounded-tile border border-border bg-surface px-2.5 focus-within:border-ink">
          <MagnifyingGlass size={14} className="shrink-0 text-ink-muted" aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search categories" aria-label="Search categories" className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-muted [&::-webkit-search-cancel-button]:hidden" />
        </div>
      )}
      <div className={current ? "ml-3 border-l border-border pl-2" : ""}>
        {res !== null ? (
          res.length === 0 ? <p className="px-1 py-2 text-caption text-ink-muted" role="status">{busy ? "Searching…" : "No categories found"}</p>
            : <VirtualList items={res} rowHeight={rowH} maxHeight={288} label="Matching categories" itemKey={(c) => c.handle} renderRow={(c) => row({ ...c, count: c.productCount })} />
        ) : kids.length > 40 ? (
          <VirtualList items={kids} rowHeight={rowH} maxHeight={288} label="Subcategories" itemKey={(c) => c.handle} renderRow={row} />
        ) : (
          <ul>{kids.map((c) => <li key={c.handle}>{row(c)}</li>)}</ul>
        )}
      </div>
    </nav>
  );
}
