import { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion, useMotionValueEvent, useScroll } from "motion/react";
import { GithubLogo, List, X } from "@phosphor-icons/react";
import { GITHUB_URL, SIGNUP_URL } from "./lib";
import Legal, { LEGAL_PATHS } from "./Legal";
import { Assistant, Branding, Faq, FinalCta, Footer, HowItWorks, Hero, OpenSource, Orders, Pricing, Problem, Tour, WorksWith } from "./sections";

const NAV = [["How it works", "#how"], ["Getting paid", "#orders"], ["AI", "#ai"], ["Open source", "#open-source"], ["Pricing", "#pricing"], ["FAQ", "#faq"]];

/** Floating pill nav: slides away while scrolling down, comes back on scroll up. */
function Header() {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setSolid(y > 12);
    if (open) return;
    setHidden(y > 160 && y > prev + 2 ? true : y < prev - 2 ? false : hidden);
  });
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  return (
    <motion.header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4" animate={{ y: hidden ? -110 : 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
      <div className={`mx-auto flex h-[60px] max-w-[1240px] items-center gap-4 rounded-pill border px-4 transition-[background,box-shadow,border-color] duration-300 sm:px-5 ${solid || open ? "border-border bg-white/90 shadow-float backdrop-blur-xl" : "border-transparent bg-white/0"}`}>
        <a href="#top" className="text-[20px] font-extrabold tracking-[-0.04em] text-ink">looq<span className="text-accent">.</span> <span className="font-semibold text-ink-muted">store</span></a>
        <nav aria-label="Main" className="mx-auto hidden items-center gap-1 lg:flex">
          {NAV.map(([l, h]) => <a key={h} href={h} className="rounded-pill px-3 py-2 text-[14px] font-medium text-ink-muted transition-colors hover:bg-tile hover:text-ink">{l}</a>)}
        </nav>
        <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" aria-label="looq store on GitHub" className="ml-auto hidden h-10 items-center gap-1.5 rounded-pill border border-border px-3.5 text-[14px] font-semibold text-ink hover:border-ink sm:inline-flex lg:ml-0"><GithubLogo size={18} weight="bold" aria-hidden="true" /> GitHub</a>
        <a href={SIGNUP_URL} className="hidden h-10 items-center rounded-pill bg-ink px-5 text-[14px] font-semibold text-white hover:bg-ink/85 sm:inline-flex lg:ml-0">Start free</a>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="mnav" aria-label={open ? "Close menu" : "Open menu"} className="ml-auto grid h-10 w-10 place-items-center rounded-full hover:bg-tile sm:ml-0 lg:hidden">{open ? <X size={22} /> : <List size={22} />}</button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav id="mnav" aria-label="Menu" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mx-auto mt-2 max-w-[1240px] rounded-[24px] border border-border bg-white p-3 shadow-float lg:hidden">
            {NAV.map(([l, h]) => <a key={h} href={h} onClick={() => setOpen(false)} className="block rounded-tile px-4 py-3 text-[16px] font-semibold text-ink hover:bg-tile">{l}</a>)}
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-tile px-4 py-3 text-[16px] font-semibold text-ink hover:bg-tile"><GithubLogo size={20} weight="bold" aria-hidden="true" /> GitHub</a>
            <a href={SIGNUP_URL} className="mt-2 flex h-12 items-center justify-center rounded-pill bg-ink text-[15px] font-semibold text-white">Start free</a>
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

export default function App() {
  const legal = LEGAL_PATHS[window.location.pathname.replace(/\/+$/, "")];
  if (legal) return <MotionConfig reducedMotion="user"><Legal page={legal} /><Footer /></MotionConfig>;
  return (
    <MotionConfig reducedMotion="user">
      <div id="top" className="min-h-screen bg-bg font-inter text-ink">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-pill focus:bg-ink focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
        <Header />
        <main id="main">
          <Hero />
          <WorksWith />
          <Problem />
          <HowItWorks />
          <Orders />
          <Assistant />
          <Branding />
          <Tour />
          <OpenSource />
          <Pricing />
          <Faq />
          <FinalCta />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
