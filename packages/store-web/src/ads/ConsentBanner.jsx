import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Switch } from "@looq-store/shared/ui";
import { useAds } from "./AdsProvider";

/** Compact cookie/consent bar. Only appears when ads need consent and no choice is stored; "Cookie settings" in the footer reopens it. */
export default function ConsentBanner() {
  const { bannerVisible, consent, accept, reject, save, closeSettings } = useAds();
  const reduced = useReducedMotion();
  const [custom, setCustom] = useState(false);
  const [ads, setAds] = useState(consent?.ads ?? false);
  return (
    <AnimatePresence>
      {bannerVisible && (
        <motion.div
          role="dialog"
          aria-label="Cookie and advertising preferences"
          aria-live="polite"
          className="fixed inset-x-3 bottom-3 z-[10040] mx-auto max-w-3xl rounded-card border border-border bg-surface p-4 font-inter text-ink shadow-float sm:inset-x-6 sm:bottom-5"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
          transition={{ duration: reduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <p className="min-w-0 flex-1 text-label text-ink-muted">
              <span className="font-semibold text-ink">Your privacy.</span> We show first-party ads without tracking. Partner ads (e.g. Google) use cookies and only load if you allow them.
            </p>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button type="button" onClick={reject} className="h-10 rounded-tile border border-border px-4 text-label font-semibold text-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">Reject</button>
              <button type="button" onClick={() => setCustom((c) => !c)} aria-expanded={custom} className="h-10 rounded-tile px-3 text-label font-semibold text-ink underline underline-offset-2 hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">Customise</button>
              <button type="button" onClick={accept} className="h-10 rounded-tile bg-ink px-4 text-label font-semibold text-bg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">Accept all</button>
            </div>
          </div>
          <AnimatePresence initial={false}>
            {custom && (
              <motion.div initial={reduced ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduced ? 0 : 0.2 }} className="overflow-hidden">
                <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <Switch checked={ads} onChange={setAds} label="Partner & personalised ads" description="Allows third-party ad scripts and cookies. Essential cookies (cart) are always on." className="min-w-0 flex-1" />
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { save(ads); }} className="h-10 rounded-tile bg-ink px-4 text-label font-semibold text-bg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">Save choices</button>
                    {consent && <button type="button" onClick={closeSettings} className="h-10 rounded-tile px-3 text-label font-semibold text-ink-muted hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">Cancel</button>}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
