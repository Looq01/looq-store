import { Suspense } from "react";
import { useLocation, useOutlet } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Spinner } from "@looq-store/core/ui";
import { useStore } from "../store/StoreProvider";
import AnnouncementBar from "./AnnouncementBar";
import Navbar from "./Navbar";
import Footer from "./Footer";
import CartDrawer from "./CartDrawer";
import FlyLayer from "./FlyLayer";
import { PageSkeleton } from "./Skeletons";

export default function Layout() {
  const { pathname } = useLocation();
  const outlet = useOutlet();
  const reduced = useReducedMotion();
  const { boot, reload, ready, announcement } = useStore();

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
        <AnimatePresence mode="wait" initial={false} onExitComplete={() => window.scrollTo(0, 0)}>
          <motion.div
            key={pathname}
            initial={reduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: reduced ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <Suspense fallback={<PageSkeleton />}>{outlet}</Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
      <CartDrawer />
      <FlyLayer />
      <div className="sr-only" aria-live="polite" role="status">{announcement}</div>
    </div>
  );
}
