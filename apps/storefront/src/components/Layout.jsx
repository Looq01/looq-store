import { Suspense } from "react";
import { useEffect, useRef } from "react";
import { useLocation, useNavigationType, useOutlet } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Spinner } from "@looq-store/shared/ui";
import { useStore } from "../store/StoreProvider";
import AnnouncementBar from "./AnnouncementBar";
import Navbar from "./Navbar";
import Footer from "./Footer";
import CartDrawer from "./CartDrawer";
import FlyLayer from "./FlyLayer";
import ConsentBanner from "../ads/ConsentBanner";
import AssistantLauncher from "../assistant/AssistantLauncher";
import { readScroll, restoreScroll, saveScroll, scrollKey } from "../lib/scroll";
import { PageSkeleton } from "./Skeletons";
import { getTenant, isShopClosed, isShopMissing } from "../lib/backend";

/** Routes that share one component (listing, search) keep one transition key so filters/categories don't replay the page animation. */
const transitionKey = (p) => (p === "/shop" || p === "/search" || p.startsWith("/c/") ? "listing" : p);

const variants = {
  enter: ({ dir, reduced }) => (reduced ? { opacity: 0 } : { opacity: 0, x: dir * 28 }),
  center: { opacity: 1, x: 0 },
  exit: ({ dir, reduced }) => (reduced ? { opacity: 0 } : { opacity: 0, x: dir * -28 }),
};

/** Remember the scroll position of every history entry and put it back on back/forward (the page may still be growing: retries). */
function useScrollMemory(location, navType) {
  const key = scrollKey(location);
  // Read the leaving page's position while rendering: by the time effects clean up, the new route has already reflowed the old
  // page (phones drop the header on product pages), so Back would land short.
  const shown = useRef(key);
  if (shown.current !== key) {
    saveScroll(shown.current, { y: window.scrollY });
    shown.current = key;
  }
  useEffect(() => { if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual"; }, []);
  useEffect(() => {
    let t;
    const on = () => { clearTimeout(t); t = setTimeout(() => saveScroll(key, { y: window.scrollY }), 120); };
    window.addEventListener("scroll", on, { passive: true });
    return () => { clearTimeout(t); window.removeEventListener("scroll", on); };
  }, [key]);
  useEffect(() => {
    if (navType !== "POP") return undefined;
    const y = readScroll(key)?.y;
    if (!y) return undefined;
    return restoreScroll(y);
  }, [key, navType]);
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
  // sample shops and the demo shop must not be indexed
  const noindex = !!getTenant()?.sampleData || getTenant()?.slug === "demo" || window.location.hostname.split(".")[0] === "demo";
  useEffect(() => {
    if (!noindex) return undefined;
    const el = document.createElement("meta");
    el.name = "robots";
    el.content = "noindex";
    document.head.appendChild(el);
    return () => el.remove();
  }, [noindex]);

  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center bg-bg" role="status" aria-label="Loading store">
        <Spinner size={28} />
      </div>
    );
  }

  if (isShopClosed()) {
    return (
      <main className="grid min-h-dvh place-items-center bg-bg px-5 font-inter text-ink">
        <div className="max-w-md text-center">
          <p className="text-[20px] font-extrabold tracking-[-0.04em]">looq<span className="text-accent">.</span> <span className="font-semibold text-ink-muted">store</span></p>
          <h1 className="mt-6 text-[30px] font-extrabold leading-tight tracking-[-0.03em]">This shop is opening soon</h1>
          <p className="mt-3 text-body text-ink-muted">The owner is still setting up <span className="font-semibold text-ink">{typeof window !== "undefined" ? window.location.host : "this shop"}</span>. Please check back a little later.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => window.location.reload()} className="inline-flex h-12 items-center rounded-pill bg-ink px-6 text-[15px] font-semibold text-bg hover:opacity-90">Check again</button>
            <a href="https://looqstore.com/" className="inline-flex h-12 items-center rounded-pill border border-border px-6 text-[15px] font-semibold text-ink hover:bg-tile">Go to looqstore.com</a>
          </div>
        </div>
      </main>
    );
  }

  if (isShopMissing()) {
    return (
      <main className="grid min-h-dvh place-items-center bg-bg px-5 font-inter text-ink">
        <div className="max-w-md text-center">
          <p className="text-[20px] font-extrabold tracking-[-0.04em]">looq<span className="text-accent">.</span> <span className="font-semibold text-ink-muted">store</span></p>
          <h1 className="mt-6 text-[30px] font-extrabold leading-tight tracking-[-0.03em]">There's no shop here</h1>
          <p className="mt-3 text-body text-ink-muted">Nobody has a shop at <span className="font-semibold text-ink">{typeof window !== "undefined" ? window.location.host : "this address"}</span>. Check the spelling, or make it yours.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a href="https://looqstore.com/" className="inline-flex h-12 items-center rounded-pill bg-ink px-6 text-[15px] font-semibold text-bg hover:opacity-90">Open your own shop</a>
            <a href="https://looqstore.com/" className="inline-flex h-12 items-center rounded-pill border border-border px-6 text-[15px] font-semibold text-ink hover:bg-tile">Go to looqstore.com</a>
          </div>
        </div>
      </main>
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
      {getTenant()?.sampleData && (
        <div className="bg-ink px-4 py-2 text-center text-caption leading-snug text-bg">
          This shop is still being set up: the products shown are <span className="font-semibold">samples</span> and can't be ordered yet.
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
      <AssistantLauncher />
      <FlyLayer />
      <div className="sr-only" aria-live="polite" role="status">{announcement}</div>
    </div>
  );
}
