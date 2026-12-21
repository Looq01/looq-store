import { Suspense } from "react";
import { useEffect, useRef } from "react";
import { useLocation, useNavigationType, useOutlet } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Spinner } from "@looq-store/core/ui";
import { useStore } from "../store/StoreProvider";
import AnnouncementBar from "./AnnouncementBar";
import Navbar from "./Navbar";
import Footer from "./Footer";
import CartDrawer from "./CartDrawer";
import FlyLayer from "./FlyLayer";
import ConsentBanner from "../ads/ConsentBanner";
import { readScroll, restoreScroll, saveScroll } from "../lib/scroll";
import { PageSkeleton } from "./Skeletons";

/** Routes that share one component (listing, search) keep one transition key so filters/categories don't replay the page animation. */
const transitionKey = (p) => (p === "/shop" || p === "/search" || p.startsWith("/c/") ? "listing" : p);

const variants = {
  enter: ({ dir, reduced }) => (reduced ? { opacity: 0 } : { opacity: 0, x: dir * 28 }),
  center: { opacity: 1, x: 0 },
  exit: ({ dir, reduced }) => (reduced ? { opacity: 0 } : { opacity: 0, x: dir * -28 }),
};

/** Remember the scroll position of every history entry and put it back on back/forward (the page may still be growing: retries). */
function useScrollMemory(location, navType) {
  useEffect(() => { if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual"; }, []);
  useEffect(() => {
    let t;
    const on = () => { clearTimeout(t); t = setTimeout(() => saveScroll(location.key, { y: window.scrollY }), 120); };
    window.addEventListener("scroll", on, { passive: true });
    return () => { clearTimeout(t); window.removeEventListener("scroll", on); saveScroll(location.key, { y: window.scrollY }); };
  }, [location.key]);
  useEffect(() => {
    if (navType !== "POP") return undefined;
    const y = readScroll(location.key)?.y;
    if (!y) return undefined;
    return restoreScroll(y);
  }, [location.key, navType]);
}

export default function Layout() {
  const location = useLocation();
  const { pathname } = location;
  const navType = useNavigationType();
  const outlet = useOutlet();
  const reduced = useReducedMotion();
  const { boot, reload, ready, announcement } = useStore();
  // forward = content moves left, back (POP) = content moves right
  const dir = navType === "POP" ? -1 : 1;
  const navRef = useRef(navType);
  navRef.current = navType;
  useScrollMemory(location, navType);

  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center bg-bg" role="status" aria-label="Loading store">
        <Spinner size={28} />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-bg font-inter text-ink">
      <a href="#main" className="sr-only z-[10050] rounded-pill bg-ink px-4 py-2 text-label text-bg focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      {boot === "error" && (
        <div role="alert" className="bg-warning/15 px-4 py-2 text-center text-caption text-ink">
          We're having trouble reaching the store.{" "}
          <button type="button" onClick={reload} className="font-semibold underline underline-offset-2">Retry</button>
        </div>
      )}
      <AnnouncementBar />
      <Navbar />
      <main id="main" className="flex-1" tabIndex={-1}>
        <AnimatePresence mode="wait" initial={false} custom={{ dir, reduced }} onExitComplete={() => { if (navRef.current !== "POP") window.scrollTo(0, 0); }}>
          <motion.div
            key={transitionKey(pathname)}
            custom={{ dir, reduced }}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <Suspense fallback={<PageSkeleton />}>{outlet}</Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
      <CartDrawer />
      <ConsentBanner />
      <FlyLayer />
      <div className="sr-only" aria-live="polite" role="status">{announcement}</div>
    </div>
  );
}
