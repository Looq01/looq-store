import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "motion/react";
import { List, MagnifyingGlass, Package, ShoppingBag } from "@phosphor-icons/react";
import { BottomSheet, IconButton } from "@looq-store/core/ui";
import { useStore, useCategories } from "../store/StoreProvider";
import useScrollDirection from "../hooks/useScrollDirection";
import Logo from "./Logo";
import SearchBox from "./SearchBox";
import Container from "./Container";

const linkCls = (active) =>
  `relative py-1 text-label font-medium transition-colors after:absolute after:-bottom-0.5 after:left-0 after:h-[2px] after:w-full after:origin-left after:rounded-pill after:bg-ink after:transition-transform after:duration-300 after:ease-ls-out
   focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2
   ${active ? "text-ink after:scale-x-100" : "text-ink-muted hover:text-ink after:scale-x-0 hover:after:scale-x-100"}`;

export default function Navbar() {
  const { cart, openCart, bump } = useStore();
  const { categories } = useCategories();
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  const { hidden, scrolled } = useScrollDirection();
  const [menu, setMenu] = useState(false);
  const [searching, setSearching] = useState(false);
  const [peek, setPeek] = useState(false);
  const bumpCtl = useAnimationControls();

  useEffect(() => { setMenu(false); setSearching(false); }, [pathname]);
  useEffect(() => {
    if (!bump || reduced) return;
    bumpCtl.start({ scale: [1, 1.3, 0.92, 1], transition: { duration: 0.5 } });
  }, [bump, reduced, bumpCtl]);
  useEffect(() => {
    let t;
    const show = () => { setPeek(true); clearTimeout(t); t = setTimeout(() => setPeek(false), 1600); };
    window.addEventListener("looq:show-nav", show);
    return () => { window.removeEventListener("looq:show-nav", show); clearTimeout(t); };
  }, []);

  const shop = categories.slice(0, 5);
  const offscreen = hidden && !peek && !searching && !menu;

  return (
    <header
      className={`sticky top-0 z-40 border-b bg-surface/90 backdrop-blur-md transition-[transform,border-color] duration-300 ease-ls-out ${scrolled ? "border-border" : "border-transparent"} ${offscreen ? "-translate-y-full" : "translate-y-0"}`}
    >
      <Container className="flex h-16 items-center gap-3 lg:gap-8">
        <div className="flex items-center gap-1 lg:hidden">
          <IconButton icon={List} label="Open menu" onClick={() => setMenu(true)} className="-ml-2" />
        </div>
        <Logo />

        <nav aria-label="Main" className="ml-2 hidden items-center gap-6 lg:flex">
          <NavLink to="/shop" end className={({ isActive }) => linkCls(isActive)}>Shop all</NavLink>
          {shop.map((c) => (
            <NavLink key={c.name} to={`/c/${encodeURIComponent(c.name)}`} className={({ isActive }) => linkCls(isActive)}>{c.name}</NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <SearchBox className="hidden w-64 xl:w-80 lg:block" />
          <IconButton icon={MagnifyingGlass} label="Search" className="lg:hidden" onClick={() => setSearching((s) => !s)} aria-expanded={searching} />
          <Link to="/track" className="hidden h-10 items-center gap-1.5 rounded-pill px-3 text-label font-medium text-ink-muted transition-colors hover:bg-tile hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink xl:inline-flex">
            <Package size={18} aria-hidden="true" /> Track order
          </Link>
          <motion.span animate={bumpCtl} data-cart-target className="inline-grid">
            <IconButton icon={ShoppingBag} label={`Cart, ${cart.itemCount} ${cart.itemCount === 1 ? "item" : "items"}`} badge={cart.itemCount} onClick={openCart} tooltip={false} />
          </motion.span>
        </div>
      </Container>

      <AnimatePresence initial={false}>
        {searching && (
          <motion.div
            key="m-search"
            className="overflow-hidden border-t border-border lg:hidden"
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <Container className="py-2.5">
              <SearchBox autoFocus onDone={() => setSearching(false)} />
            </Container>
          </motion.div>
        )}
      </AnimatePresence>

      <BottomSheet open={menu} onClose={() => setMenu(false)} title="Menu">
        <nav aria-label="Mobile" className="flex flex-col">
          {[{ to: "/", label: "Home" }, { to: "/shop", label: "Shop all" }, ...categories.map((c) => ({ to: `/c/${encodeURIComponent(c.name)}`, label: c.name, count: c.count }))].map((l) => (
            <Link key={l.to} to={l.to} onClick={() => setMenu(false)} className="flex min-h-12 items-center justify-between border-b border-border text-[17px] font-medium text-ink">
              {l.label}
              {l.count != null && <span className="text-caption text-ink-muted">{l.count}</span>}
            </Link>
          ))}
          <Link to="/track" onClick={() => setMenu(false)} className="flex min-h-12 items-center gap-2 border-b border-border text-[17px] font-medium text-ink"><Package size={20} aria-hidden="true" /> Track your order</Link>
          <Link to="/p/contact" onClick={() => setMenu(false)} className="flex min-h-12 items-center text-[17px] font-medium text-ink">Contact us</Link>
        </nav>
      </BottomSheet>
    </header>
  );
}
