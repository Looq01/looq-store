import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CaretRight, MagnifyingGlass, SquaresFour } from "@phosphor-icons/react";
import { EmptyState, Spinner } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { categoryHref } from "../lib/filters";
import { useCategoryTree } from "../hooks/useCategoryTree";
import useDebounced from "../hooks/useDebounced";
import usePageTitle from "../hooks/usePageTitle";
import Container from "../components/Container";
import Breadcrumb from "../components/Breadcrumb";
import ErrorState from "../components/ErrorState";
import VirtualList from "../components/VirtualList";

const ROW = 48;

/** All categories: a searchable tree that loads children only when a node is expanded. The list is virtualised, so thousands of nodes are fine. */
export default function Categories() {
  usePageTitle("All categories");
  const { items: roots, loading, error, refetch } = useCategoryTree(2);
  const [open, setOpen] = useState(() => new Set());
  const [kids, setKids] = useState({}); // handle -> Category[] | "loading" | "error"
  const [q, setQ] = useState("");
  const term = useDebounced(q.trim(), 250);
  const [found, setFound] = useState(null);
  const [searching, setSearching] = useState(false);

  // children that came with the tree (depth 2) need no request
  const known = useMemo(() => {
    const m = {};
    const walk = (list) => list.forEach((c) => { if (c.children?.length) { m[c.handle] = c.children; walk(c.children); } });
    walk(roots);
    return m;
  }, [roots]);

  const load = useCallback((handle) => {
    setKids((k) => ({ ...k, [handle]: "loading" }));
    api.categories(handle, 1).then((r) => setKids((k) => ({ ...k, [handle]: r?.items || [] }))).catch(() => setKids((k) => ({ ...k, [handle]: "error" })));
  }, []);
  const toggle = (c) => {
    const next = new Set(open);
    if (next.has(c.handle)) next.delete(c.handle);
    else {
      next.add(c.handle);
      if (!known[c.handle] && (!kids[c.handle] || kids[c.handle] === "error")) load(c.handle);
    }
    setOpen(next);
  };

  useEffect(() => {
    if (term.length < 2) { setFound(null); setSearching(false); return undefined; }
    const c = new AbortController();
    setSearching(true);
    api.categorySearch(term, 50, { signal: c.signal }).then((r) => { setFound(r?.items || []); setSearching(false); }).catch((e) => { if (e?.name !== "AbortError") { setFound([]); setSearching(false); } });
    return () => c.abort();
  }, [term]);

  const rows = useMemo(() => {
    if (found) return found.map((c) => ({ kind: "cat", c, depth: 0, path: c.path }));
    const out = [];
    const walk = (list, depth) => {
      for (const c of list) {
        out.push({ kind: "cat", c, depth });
        if (open.has(c.handle)) {
          const ch = known[c.handle] || kids[c.handle];
          if (ch === "loading") out.push({ kind: "state", depth: depth + 1, text: "Loading…", key: `${c.handle}#l` });
          else if (ch === "error") out.push({ kind: "retry", depth: depth + 1, handle: c.handle, key: `${c.handle}#e` });
          else if (Array.isArray(ch)) walk(ch, depth + 1);
        }
      }
    };
    walk(roots, 0);
    return out;
  }, [found, roots, open, kids, known]);

  const renderRow = (r) => {
    const pad = { paddingLeft: r.depth * 20 };
    if (r.kind === "state") return <div style={pad} className="flex h-full items-center gap-2 px-3 text-caption text-ink-muted"><Spinner size={14} /> {r.text}</div>;
    if (r.kind === "retry") return <div style={pad} className="flex h-full items-center gap-2 px-3 text-caption text-ink-muted">Couldn't load. <button type="button" onClick={() => load(r.handle)} className="font-semibold text-accent underline">Retry</button></div>;
    const { c } = r;
    const isOpen = open.has(c.handle);
    return (
      <div style={pad} className="flex h-full items-center gap-1 border-b border-border/60 pr-3">
        {!found && c.hasChildren ? (
          <button type="button" aria-expanded={isOpen} aria-label={`${isOpen ? "Collapse" : "Expand"} ${c.name}`} onClick={() => toggle(c)} className="grid h-9 w-9 shrink-0 place-items-center rounded-pill text-ink-muted hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
            <CaretRight size={14} weight="bold" className={`transition-transform duration-200 ${isOpen ? "rotate-90" : ""}`} aria-hidden="true" />
          </button>
        ) : <span className="h-9 w-9 shrink-0" aria-hidden="true" />}
        <Link to={categoryHref(c.handle)} className="min-w-0 flex-1 truncate rounded-[4px] text-body font-medium text-ink hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
          {c.name}{r.path?.length > 1 && <span className="ml-1.5 text-caption font-normal text-ink-muted">in {r.path.slice(0, -1).join(" › ")}</span>}
        </Link>
        {c.productCount != null && <span className="shrink-0 text-caption tabular-nums text-ink-muted">{c.productCount.toLocaleString("en-IN")}</span>}
      </div>
    );
  };

  return (
    <Container size="narrow" className="py-6 sm:py-10">
      <Breadcrumb items={[{ to: "/", label: "Home" }, { label: "All categories" }]} className="mb-3" />
      <h1 className="text-[28px] font-extrabold leading-9 tracking-[-0.02em] sm:text-[36px] sm:leading-[44px]">All categories</h1>
      <div className="mt-5 flex h-12 items-center gap-2 rounded-tile border border-border bg-surface px-4 focus-within:border-ink">
        <MagnifyingGlass size={18} className="shrink-0 text-ink-muted" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search categories" aria-label="Search categories" className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-muted [&::-webkit-search-cancel-button]:hidden" />
        {searching && <Spinner size={16} />}
      </div>
      <div className="mt-4 rounded-card border border-border">
        {loading && !roots.length ? <div className="grid h-40 place-items-center"><Spinner size={24} /></div>
          : error && !roots.length ? <ErrorState error={error} onRetry={refetch} />
          : rows.length === 0 ? <EmptyState icon={SquaresFour} title={found ? "No categories match" : "No categories yet"} description={found ? "Try a different word." : "Categories appear here once products are added."} />
          : <VirtualList items={rows} rowHeight={ROW} maxHeight={ROW * 12} label="Categories" itemKey={(r, i) => (r.kind === "cat" ? `${r.c.handle}:${r.depth}` : r.key || i)} renderRow={renderRow} />}
      </div>
    </Container>
  );
}
