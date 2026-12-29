import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { GithubLogo, List, X } from "@phosphor-icons/react";
import { GITHUB_URL, SIGNUP_URL } from "./lib";
import { openLogin, openSignup } from "./signupStore";
import { Wordmark } from "./ui";

const NAV = [["How it works", "/#how"], ["Getting paid", "/#orders"], ["AI", "/#ai"], ["Open source", "/#open-source"], ["Pricing", "/#pricing"], ["FAQ", "/#faq"], ["Blog", "/blog"]];

/** Floating pill nav: always visible, gets a solid background once the page is scrolled. */
export default function Header() {
  const { scrollY } = useScroll();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const menuBtn = useRef(null);
  useMotionValueEvent(scrollY, "change", (y) => setSolid(y > 12));
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
      {solid && <div className="absolute inset-x-0 top-0 h-[80px] bg-white/85 backdrop-blur-md sm:h-[88px]" aria-hidden="true" />}
      <div className={`mx-auto flex h-[60px] max-w-[1240px] items-center gap-4 rounded-pill border px-4 transition-[background,box-shadow,border-color] duration-300 sm:px-5 ${solid || open ? "border-border bg-white/90 shadow-float backdrop-blur-xl" : "border-transparent bg-white/0"}`}>
        <Wordmark />
        <nav aria-label="Main" className="mx-auto hidden items-center gap-1 lg:flex">
          {NAV.map(([l, h]) => <a key={h} href={h} className="rounded-pill px-3 py-2 text-[14px] font-medium text-ink-muted transition-colors hover:bg-tile hover:text-ink">{l}</a>)}
        </nav>
        <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" aria-label="looq store on GitHub" data-cta="header-github" className="ml-auto hidden h-10 items-center gap-1.5 rounded-pill border border-border px-3.5 text-[14px] font-semibold text-ink hover:border-ink sm:inline-flex lg:ml-0"><GithubLogo size={18} weight="bold" aria-hidden="true" /> GitHub</a>
        <a href="/?login=1" onClick={(e) => { e.preventDefault(); openLogin(e.currentTarget); }} data-cta="header-login" className="hidden h-10 items-center rounded-pill px-3.5 text-[14px] font-semibold text-ink transition-colors hover:bg-tile sm:inline-flex lg:ml-0">Log in</a>
        <a href={SIGNUP_URL} data-cta="header-signup" className="hidden h-10 items-center rounded-pill bg-accent px-5 text-[14px] font-semibold text-ink hover:bg-accent/80 sm:inline-flex lg:ml-0">Get started</a>
        <button ref={menuBtn} type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="mnav" aria-label={open ? "Close menu" : "Open menu"} className="ml-auto grid h-10 w-10 place-items-center rounded-full hover:bg-tile sm:ml-0 lg:hidden">{open ? <X size={22} /> : <List size={22} />}</button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav id="mnav" aria-label="Menu" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mx-auto mt-2 max-w-[1240px] rounded-[24px] border border-border bg-white p-3 shadow-float lg:hidden">
            {NAV.map(([l, h]) => <a key={h} href={h} onClick={() => setOpen(false)} className="block rounded-tile px-4 py-3 text-[16px] font-semibold text-ink hover:bg-tile">{l}</a>)}
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" data-cta="menu-github" className="flex items-center gap-2 rounded-tile px-4 py-3 text-[16px] font-semibold text-ink hover:bg-tile"><GithubLogo size={20} weight="bold" aria-hidden="true" /> GitHub</a>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setOpen(false); openLogin(menuBtn.current); }} data-cta="menu-login" className="flex h-12 items-center justify-center rounded-pill border border-border text-[15px] font-semibold text-ink hover:border-ink">Log in</button>
              <a href={SIGNUP_URL} onClick={(e) => { if (e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) { e.preventDefault(); setOpen(false); openSignup(menuBtn.current); } }} data-cta="menu-signup" className="flex h-12 items-center justify-center rounded-pill bg-accent text-[15px] font-semibold text-ink">Get started</a>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
