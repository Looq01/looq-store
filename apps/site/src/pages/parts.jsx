// Building blocks for the landing pages. Plain, static markup (no scroll animations), so the whole text is visible in the prerendered HTML.
import Shell from "../Shell";
import { Container, CtaButton, Eyebrow } from "../ui";
import { ArrowRight } from "@phosphor-icons/react";
import { SIGNUP_URL } from "../lib";

export const prose = "mt-4 text-[17px] leading-[1.75] text-ink/90";
export const link = "font-medium text-ink underline decoration-accent/50 underline-offset-[3px] hover:decoration-accent";

export function Page({ eyebrow, title, lead, children }) {
  return (
    <Shell>
      <article className="pb-20 pt-[120px] sm:pb-28 sm:pt-[150px]">
        <header>
          <Container className="max-w-[860px]">
            <Eyebrow>{eyebrow}</Eyebrow>
            <h1 className="mt-3 text-[36px] font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-[52px]">{title}</h1>
            <p className="mt-5 text-[18px] leading-8 text-ink-muted sm:text-[20px]">{lead}</p>
          </Container>
        </header>
        {children}
      </article>
    </Shell>
  );
}

export function Block({ title, children }) {
  return (
    <section className="mt-14">
      <Container className="max-w-[860px]">
        <h2 className="text-[26px] font-extrabold leading-[1.15] tracking-[-0.03em] sm:text-[32px]">{title}</h2>
        {children}
      </Container>
    </section>
  );
}

export function Steps({ items }) {
  return <ol className="mt-5 list-decimal space-y-3 pl-6 text-[17px] leading-[1.75] text-ink/90 marker:font-semibold marker:text-accent-strong">{items.map(([t, d]) => <li key={t} className="pl-1"><strong className="font-semibold text-ink">{t}</strong> {d}</li>)}</ol>;
}

export function Bullets({ items }) {
  return <ul className="mt-5 list-disc space-y-2.5 pl-6 text-[17px] leading-[1.75] text-ink/90 marker:text-accent-strong">{items.map((x, i) => <li key={i} className="pl-1">{x}</li>)}</ul>;
}

export function Table({ label, head, rows }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="mt-6 overflow-x-auto rounded-card border border-border bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
      <table className="w-full min-w-[520px] border-collapse text-left text-[15px] leading-6">
        <caption className="sr-only">{label}</caption>
        <thead><tr>{head.map((c) => <th key={c} scope="col" className="border-b border-border bg-tile px-4 py-3 font-semibold text-ink">{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-border last:border-0">{r.map((c, k) => (k === 0 ? <th key={k} scope="row" className="px-4 py-3 font-semibold text-ink">{c}</th> : <td key={k} className="px-4 py-3 text-ink/90">{c}</td>))}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function Questions({ items }) {
  return (
    <div className="mt-6 divide-y divide-border rounded-card border border-border bg-white">
      {items.map(([q, a]) => <div key={q} className="p-5"><h3 className="text-[18px] font-bold leading-[1.3] tracking-[-0.015em]">{q}</h3><p className="mt-2 text-[16px] leading-7 text-ink/90">{a}</p></div>)}
    </div>
  );
}

export function StartCta({ title, text, cta = "Create my shop", id }) {
  return (
    <section className="mt-16">
      <Container className="max-w-[860px]">
        <div className="rounded-[28px] bg-ink p-8 text-white sm:p-10">
          <h2 className="text-[26px] font-extrabold leading-[1.15] tracking-[-0.03em] sm:text-[32px]">{title}</h2>
          <p className="mt-3 max-w-[560px] text-[16px] leading-7 text-white/70">{text}</p>
          <CtaButton href={SIGNUP_URL} variant="light" icon={ArrowRight} className="mt-6" data-cta={id}>{cta}</CtaButton>
        </div>
      </Container>
    </section>
  );
}
