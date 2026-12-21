import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretDown } from "@phosphor-icons/react";
import { useCategoryTree } from "../hooks/useCategoryTree";
import { emptyFilters, categoryHref, toApiQuery } from "../lib/filters";
import { warmListing } from "../hooks/useInfiniteProducts";
import { prefetchRoute } from "../routes";
import Container from "./Container";

const linkCls = (active) =>
  `relative inline-flex items-center gap-1 py-1 text-label font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 ${active ? "text-ink" : "text-ink-muted hover:text-ink"}`;

const MAX_TOP = 8;
const warm = (handle) => {
  prefetchRoute("Listing");
  warmListing(toApiQuery({ ...emptyFilters(), category: handle }));
};

function Panel({ c, onNavigate }) {
  const cols = (c.children || []).slice(0, 12);
  return (
    <Container size="wide" className="py-6">
      <div className="grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4 xl:grid-cols-6">
        {cols.map((k) => (
          <div key={k.handle} className="min-w-0">
            <Link to={categoryHref(k.handle)} onClick={onNavigate} className="block truncate rounded-[4px] text-label font-semibold text-ink hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">{k.name}</Link>
            {k.children?.length > 0 && (
              <ul className="mt-1.5 space-y-0.5">
                {k.children.slice(0, 7).map((g) => (
                  <li key={g.handle}><Link to={categoryHref(g.handle)} onClick={onNavigate} className="block truncate rounded-[4px] py-0.5 text-body text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">{g.name}</Link></li>
                ))}
                {k.children.length > 7 && <li><Link to={categoryHref(k.handle)} onClick={onNavigate} className="block py-0.5 text-caption font-semibold text-accent hover:underline">See all</Link></li>}
              </ul>
            )}
          </div>
        ))}
      </div>
      <Link to={categoryHref(c.handle)} onClick={onNavigate} className="mt-5 inline-block rounded-[4px] text-label font-semibold text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
        Shop all {c.name}{c.productCount ? ` (${c.productCount.toLocaleString("en-IN")})` : ""} →
      </Link>
    </Container>
  );
}

/** Desktop category bar. Only the top two levels are loaded; hover/focus opens a panel (Esc closes). Hover also warms the listing. */
export default function MegaMenu() {
  const { items } = useCategoryTree(2);
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(null);
  const timer = useRef(null);
  const top = items.slice(0, MAX_TOP);

  useEffect(() => { setOpen(null); }, [pathname]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const schedule = useCallback((v, ms) => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(v), ms); }, []);
  const activeHandle = top.find((c) => pathname === `/c/${c.handle}` || pathname.startsWith(`/c/${c.handle}/`))?.handle ?? null;
  const hot = open ?? activeHandle ?? (pathname === "/shop" ? "__shop" : null);

  const indicator = (id) => hot === id && <motion.span layoutId="nav-indicator" aria-hidden="true" className="absolute -bottom-0.5 left-0 h-[2px] w-full rounded-pill bg-ink" transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 40 }} />;

  return (
    <nav aria-label="Main" className="hidden shrink-0 items-center gap-5 lg:flex xl:gap-6" onMouseLeave={() => schedule(null, 160)}>
      <NavLink to="/shop" end className={({ isActive }) => linkCls(isActive)} onMouseEnter={() => { warm(""); schedule(null, 60); }}>
        Shop all{indicator("__shop")}
      </NavLink>
      {top.map((c, i) => {
        const has = (c.children?.length || 0) > 0;
        const isOpen = open === c.handle && has;
        return (
          <div
            key={c.handle}
            className={i >= 5 ? "max-2xl:hidden" : i >= 3 ? "max-xl:hidden" : ""}
            onMouseEnter={() => { warm(c.handle); schedule(c.handle, 90); }}
            onFocus={() => { warm(c.handle); clearTimeout(timer.current); setOpen(c.handle); }}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen((o) => (o === c.handle ? null : o)); }}
            onKeyDown={(e) => { if (e.key === "Escape" && isOpen) { e.stopPropagation(); setOpen(null); e.currentTarget.querySelector("a")?.focus(); } }}
          >
            <Link to={categoryHref(c.handle)} aria-haspopup={has ? "true" : undefined} aria-expanded={has ? isOpen : undefined} className={linkCls(hot === c.handle)}>
              {c.name}
              {has && <CaretDown size={10} weight="bold" aria-hidden="true" className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />}
              {indicator(c.handle)}
            </Link>
            <AnimatePresence>
              {isOpen && (
                <motion.div
                  key="panel"
                  className="absolute inset-x-0 top-full z-50 border-b border-border bg-surface shadow-float"
                  initial={reduced ? false : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: reduced ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                  onMouseEnter={() => clearTimeout(timer.current)}
                >
                  <Panel c={c} onNavigate={() => setOpen(null)} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
      <Link to="/categories" onMouseEnter={() => prefetchRoute("Categories")} className={linkCls(pathname === "/categories")}>All categories{indicator("__all")}</Link>
    </nav>
  );
}
