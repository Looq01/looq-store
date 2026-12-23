import { useEffect } from "react";
import { ArrowLeft } from "@phosphor-icons/react";

import { PRIVACY, TERMS, UPDATED } from "./legalText";

export const LEGAL_PATHS = { "/privacy": "privacy", "/terms": "terms" };

export default function Legal({ page }) {
  const privacy = page === "privacy";
  const title = privacy ? "Privacy policy" : "Terms of service";
  const sections = privacy ? PRIVACY : TERMS;
  useEffect(() => { document.title = `${title} · looq store`; window.scrollTo(0, 0); }, [title]);
  return (
    <div className="min-h-screen bg-bg font-inter text-ink">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
          <a href="/" className="text-[20px] font-extrabold tracking-[-0.04em] text-ink">looq<span className="text-accent">.</span> <span className="font-semibold text-ink-muted">store</span></a>
          <a href="/" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink-muted hover:text-ink"><ArrowLeft size={16} /> Back to home</a>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
        <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent">Legal</p>
        <h1 className="mt-2 text-[36px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[44px]">{title}</h1>
        <p className="mt-3 text-[15px] text-ink-muted">Last updated {UPDATED}. Written in plain words on purpose.</p>
        <nav aria-label="On this page" className="mt-8 rounded-[16px] border border-border bg-white p-5">
          <p className="text-label font-semibold">On this page</p>
          <ol className="mt-3 grid gap-1.5 text-[14px] text-ink-muted sm:grid-cols-2">
            {sections.map(([h], i) => <li key={h}><a href={`#s${i}`} className="hover:text-ink">{i + 1}. {h}</a></li>)}
          </ol>
        </nav>
        {sections.map(([h, paras], i) => (
          <section key={h} id={`s${i}`} className="mt-10 scroll-mt-6">
            <h2 className="text-[22px] font-extrabold tracking-[-0.02em]">{i + 1}. {h}</h2>
            {paras.map((t) => <p key={t.slice(0, 40)} className="mt-3 text-[16px] leading-7 text-ink-muted">{t}</p>)}
          </section>
        ))}
        <p className="mt-14 border-t border-border pt-6 text-[14px] text-ink-muted">
          {privacy ? <>See also our <a href="/terms" className="font-semibold text-ink underline underline-offset-2">Terms of service</a>.</> : <>See also our <a href="/privacy" className="font-semibold text-ink underline underline-offset-2">Privacy policy</a>.</>}
        </p>
      </main>
    </div>
  );
}
