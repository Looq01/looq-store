import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { X } from "@phosphor-icons/react";
import WavingHand from "./WavingHand";

// The only part of the helper in the main bundle. The chat panel (and the whole create-my-shop flow) is a separate chunk,
// fetched the first time someone opens it (or points at the button).
const loadPanel = () => import("./Panel");
const Panel = lazy(loadPanel);

const BUBBLE_KEY = "looq-store:helper:bubble";
const readDismissed = () => { try { return window.sessionStorage.getItem(BUBBLE_KEY) === "1"; } catch { return false; } };
const writeDismissed = () => { try { window.sessionStorage.setItem(BUBBLE_KEY, "1"); } catch { /* storage blocked: fine */ } };

/** Round "get help" button at the bottom right with a waving hand, a one-time speech bubble and the lazy-loaded chat panel.
 *  Renders nothing on the server and on the first client render (so hydration matches); everything else starts after mount. */
export default function AssistantLauncher({ hidden = false }) {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [everOpened, setEverOpened] = useState(false);
  const [bubble, setBubble] = useState(false);
  const [wave, setWave] = useState(0);
  const btn = useRef(null);

  useEffect(() => { setMounted(true); }, []);

  // a single reminder wave now and then, until the visitor opens the helper
  useEffect(() => {
    if (!mounted || hidden || everOpened || reduced) return undefined;
    const t = setInterval(() => { if (!document.hidden) setWave((w) => w + 1); }, 12000);
    return () => clearInterval(t);
  }, [mounted, hidden, everOpened, reduced]);

  // the speech bubble: once per tab session, ~3 s after the page is up
  useEffect(() => {
    if (!mounted || hidden || readDismissed()) return undefined;
    const t = setTimeout(() => { setBubble(true); loadPanel(); }, 3000);
    return () => clearTimeout(t);
  }, [mounted, hidden]);

  if (!mounted || hidden) return null;

  const dismissBubble = () => { setBubble(false); writeDismissed(); };
  const openPanel = () => { setBubble(false); writeDismissed(); setEverOpened(true); setOpen(true); };
  const closePanel = () => { setOpen(false); setTimeout(() => btn.current?.focus({ preventScroll: true }), 0); }; // focus goes back to the launcher
  const toggle = () => (open ? closePanel() : openPanel());
  const warm = () => { loadPanel(); };

  return (
    <>
      {everOpened && (
        <Suspense fallback={null}>
          <Panel open={open} onClose={closePanel} />
        </Suspense>
      )}
      <div className="fixed z-[60] flex flex-col items-end font-inter text-ink" style={{ right: "max(1rem, env(safe-area-inset-right))", bottom: "max(1rem, env(safe-area-inset-bottom))" }}>
        {bubble && !open && (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.25 }}
            className="relative mb-3 flex max-w-[260px] items-center rounded-[18px] rounded-br-md border border-border bg-white pl-4 text-[14px] font-semibold shadow-float"
          >
            <button type="button" onClick={openPanel} data-cta="helper-bubble" className="min-h-[44px] py-2 pr-1 text-left leading-5 focus-visible:outline-none focus-visible:underline">Hi! Want help opening your shop?</button>
            <button type="button" onClick={dismissBubble} aria-label="Dismiss" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"><X size={16} weight="bold" aria-hidden="true" /></button>
          </motion.div>
        )}
        <button
          ref={btn}
          type="button"
          onClick={toggle}
          data-cta={open ? undefined : "helper-open"}
          onPointerEnter={() => { warm(); setWave((w) => w + 1); }}
          onFocus={warm}
          onTouchStart={warm}
          aria-label={open ? "Close looq helper" : "Open looq helper: get help opening your shop"}
          aria-haspopup="dialog"
          aria-expanded={open}
          className="relative grid h-14 w-14 place-items-center rounded-full bg-accent text-ink shadow-[0_8px_28px_rgba(0,0,0,.28)] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 active:scale-95"
        >
          {!everOpened && !reduced && (
            <motion.span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full border-2 border-accent"
              initial={{ scale: 1, opacity: 0.6 }} animate={{ scale: 1.45, opacity: 0 }} transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 1.2, ease: "easeOut" }} />
          )}
          {open ? <X size={24} weight="bold" aria-hidden="true" /> : (
            <WavingHand size={28} play={wave} loops={wave === 0 ? 3 : 1} delay={wave === 0 ? 0.9 : 0} />
          )}
        </button>
      </div>
    </>
  );
}
