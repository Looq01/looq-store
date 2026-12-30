import { lazy, Suspense } from "react";
import { useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { Sparkle } from "@phosphor-icons/react";
import { openAssistant, useAssistant } from "./store";
import { useAds } from "../ads/AdsProvider";
import useScrollDirection from "../hooks/useScrollDirection";

const loadPanel = () => import("./AssistantPanel");
const Panel = lazy(loadPanel);

/**
 * Floating "Ask AI" button. The chat panel is a separate chunk, fetched on first hover/focus/open.
 * Phones get a smaller round button at the left (cards keep their hearts and Add buttons on the right) that steps aside while
 * scrolling down, and none on product pages: there the buy buttons own the bottom of the screen and "Ask AI about this
 * product" sits under them.
 */
export default function AssistantLauncher() {
  const open = useAssistant((s) => s.open);
  const ever = useAssistant((s) => s.everOpened);
  const reduced = useReducedMotion();
  const { bannerVisible } = useAds(); // the cookie bar covers the launcher on phones: wait until it is answered
  const { pathname } = useLocation();
  // Out of the way where people are typing or paying: checkout, cart and the sign-in pages.
  const hidden = bannerVisible || /^\/(checkout|cart|login|signup|forgot|reset|verify|auth)(\/|$)/.test(pathname);
  const onProduct = pathname.startsWith("/product/");
  const { hidden: scrollingDown } = useScrollDirection();
  return (
    <>
      {!open && !hidden && (
        <motion.button
          type="button"
          onClick={() => openAssistant()}
          onPointerEnter={loadPanel}
          onFocus={loadPanel}
          aria-label="Ask AI: shopping assistant"
          className={`ls-noprint fixed left-4 z-[9000] md:left-auto inline-flex h-12 w-12 items-center justify-center gap-2 rounded-pill bg-ink text-label font-semibold text-bg shadow-float transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 md:right-6 md:h-[52px] md:w-auto md:px-5 md:text-body ${onProduct ? "bottom-24 max-md:hidden lg:bottom-6" : "bottom-4 md:bottom-6"} ${scrollingDown ? "max-md:invisible" : ""}`}
          initial={reduced ? false : { opacity: 0, scale: 0.8, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 26, delay: reduced ? 0 : 1.2 }}
          whileTap={reduced ? undefined : { scale: 0.96 }}
        >
          <Sparkle size={18} weight="fill" aria-hidden="true" /> <span className="max-md:hidden">Ask AI</span>
        </motion.button>
      )}
      {ever && <Suspense fallback={null}><Panel /></Suspense>}
    </>
  );
}
