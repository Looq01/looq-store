import { useEffect, useRef, useState } from "react";
import { useLocation, useMatch } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { List, MagnifyingGlass } from "@phosphor-icons/react";
import { IconButton } from "@looq-store/shared/ui";
import useScrollDirection from "../hooks/useScrollDirection";
import Logo from "./Logo";
import SearchBox from "./SearchBox";
import MegaMenu from "./MegaMenu";
import MobileMenu from "./MobileMenu";
import Container from "./Container";
import { BagAction, ProfileAction, WishlistAction } from "./HeaderBits";

export default function Navbar() {
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  const onProduct = !!useMatch("/product/:handle"); // phones get the compact product header instead (see MobileProductBar)
  const { hidden, scrolled } = useScrollDirection();
  const [menu, setMenu] = useState(false);
  const [searching, setSearching] = useState(false);
  const [peek, setPeek] = useState(false);

  useEffect(() => { setMenu(false); setSearching(false); }, [pathname]);
  useEffect(() => {
    let t;
    const show = () => { setPeek(true); clearTimeout(t); t = setTimeout(() => setPeek(false), 1600); };
    window.addEventListener("looq:show-nav", show);
    return () => { window.removeEventListener("looq:show-nav", show); clearTimeout(t); };
  }, []);

  const offscreen = hidden && !peek && !searching && !menu;

  // sticky bars below the header (listing toolbar, filter rail) read this: header height while it is shown, 0 while it slides away
  const bar = useRef(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const el = bar.current;
    if (!el) return undefined;
    const measure = () => setHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    document.documentElement.style.setProperty("--ls-sticky-top", offscreen ? "0px" : `${height}px`);
  }, [offscreen, height]);
  useEffect(() => () => document.documentElement.style.removeProperty("--ls-sticky-top"), []);

  return (
    <header
      ref={bar}
      className={`sticky top-0 z-40 border-b bg-surface/90 backdrop-blur-md transition-[transform,border-color] duration-300 ease-ls-out ${scrolled ? "border-border" : "border-transparent"} ${offscreen ? "-translate-y-full" : "translate-y-0"} ${onProduct ? "max-lg:hidden" : ""}`}
    >
      <Container size="full" className="flex h-16 items-center gap-2 lg:h-[76px] lg:gap-6 xl:gap-8">
        <IconButton icon={List} label="Open menu" onClick={() => setMenu(true)} className="-ml-2 lg:hidden" />
        <Logo />

        <MegaMenu />

        <div className="mx-auto hidden min-w-0 max-w-[720px] flex-1 lg:block">
          <SearchBox />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-0.5 lg:ml-0 lg:gap-1">
          <IconButton icon={MagnifyingGlass} label="Search" className="lg:hidden" onClick={() => setSearching((s) => !s)} aria-expanded={searching} />
          <ProfileAction />
          <WishlistAction />
          <BagAction />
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

      <MobileMenu open={menu} onClose={() => setMenu(false)} />
    </header>
  );
}
