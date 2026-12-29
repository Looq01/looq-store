import { useCallback, useEffect, useState } from "react";
import { ArrowClockwise, ArrowLeft } from "@phosphor-icons/react";
import { Button, EmptyState, Input } from "@looq-store/shared/ui";
import { Brand } from "../components/Shell";
import { Card, Notice, PageHeader, Pill } from "../components/common";
import { DailyChart, Stat, sys } from "./System";

/**
 * looqstore.com visitors, for the platform owner only (admin.looqstore.com/traffic). Shop admins never see this.
 * The numbers come from the marketing site's own beacon (apps/site/src/beacon.js): no cookies, no third party.
 */

const num = (n) => Number(n || 0).toLocaleString("en-IN");
const pct = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : "\u2014");
/** Days run on India time, like the rest of the owner dashboard. */
const indiaDay = (daysAgo = 0) => new Date(Date.now() + 19_800_000 - daysAgo * 86_400_000).toISOString().slice(0, 10);
const PRESETS = [["Today", 1], ["7 days", 7], ["30 days", 30], ["90 days", 90]];
const lastDays = (n) => ({ from: indiaDay(n - 1), to: indiaDay(0) });

/** data-cta ids on the site, in words. An id that isn't listed shows as it is. */
const CTA_NAMES = {
  "header-signup": "Header: Get started", "header-login": "Header: Log in", "header-github": "Header: GitHub",
  "menu-signup": "Phone menu: Get started", "menu-login": "Phone menu: Log in", "menu-github": "Phone menu: GitHub",
  "hero-signup": "Top of page: Create my shop", "hero-tour": "Top of page: Watch the tour",
  "oss-github": "Open source: storefront and admin", "oss-github-server": "Open source: server",
  "pricing-hosted": "Pricing: hosted plan", "pricing-selfhost": "Pricing: self-host guide", "pricing-contact": "Pricing: Contact us",
  "final-signup": "Bottom of page: Get started", "final-selfhost": "Bottom of page: Self-host it",
  "faq-contact": "FAQ: Contact us", "footer-contact": "Footer: Contact", "footer-login": "Footer: Shop owner log in",
  "blog-how": "Blog: See how it works", "blog-faq": "Blog: Read the FAQ", "post-signup": "Blog post: Get started", "post-how": "Blog post: How it works",
  "helper-bubble": "Helper: greeting bubble", "helper-open": "Helper: round button",
};
const SERIES = [
  { key: "people", label: "Likely people", fill: "bg-accent ring-1 ring-inset ring-ink/60", swatch: "bg-accent ring-1 ring-inset ring-ink/60" },
  { key: "unclear", label: "Couldn't tell", fill: "bg-border", swatch: "bg-border" },
  { key: "bots", label: "Likely bots", fill: "bg-ink", swatch: "bg-ink" },
];
const REASONS = [["ua", "say they are a bot or a script"], ["datacenter", "come from a hosting company's network"], ["webdriver", "are browsers driven by software"], ["verified", "are bots Cloudflare has verified"]];

function Table({ title, description, head, rows, empty }) {
  return (
    <Card title={title} description={description} bodyClassName="p-0">
      {rows.length === 0 ? <p className="m-5 rounded-[10px] bg-tile px-4 py-6 text-center text-label text-ink-muted">{empty}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-label">
            <caption className="sr-only">{title}</caption>
            <thead className="border-b border-border text-caption text-ink-muted">
              <tr>{head.map((h, i) => <th key={h} scope="col" className={`px-4 py-2.5 font-medium ${i ? "text-right" : ""}`}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map(([key, label, ...values]) => (
                <tr key={key} className="border-b border-border last:border-0">
                  <th scope="row" className="px-4 py-2.5 text-left font-normal text-ink [overflow-wrap:anywhere]">{label}</th>
                  {values.map((v, i) => <td key={i} className="px-4 py-2.5 text-right tabular-nums">{v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function Traffic() {
  const home = window.location.pathname.replace(/\/traffic\/?$/, "") || "/";
  const [range, setRange] = useState(() => lastDays(7));
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);
  useEffect(() => { document.title = "Site traffic \u00B7 looq store"; }, []);
  useEffect(() => {
    let stale = false; // a slower, older range must not overwrite a newer one
    setLoading(true); setError("");
    sys(`/traffic?from=${range.from}&to=${range.to}`)
      .then((d) => { if (!stale) setData(d); })
      .catch((e) => {
        if (stale) return;
        if (e.status === 401) window.location.replace(home); // sign in on the overview, then come back
        else { setData(null); setError(e.message); }
      })
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [range, nonce, home]);
  const pick = useCallback((key) => (e) => { const v = e.target.value; if (v) setRange((r) => ({ ...r, [key]: v })); }, []);

  const t = data?.totals;
  const reasons = data ? REASONS.filter(([k]) => data.reasons[k]).map(([k, text]) => `${num(data.reasons[k])} ${text}`) : [];
  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3"><Brand className="hidden sm:flex" /><Pill tone="accent">Owner dashboard</Pill></div>
          <a href={home} className="inline-flex items-center gap-1.5 rounded text-label font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"><ArrowLeft size={16} aria-hidden="true" />Overview</a>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <PageHeader
          title="looqstore.com visitors"
          description="Who landed, who looks like a bot, and who clicked."
          actions={<Button variant="secondary" size="sm" icon={ArrowClockwise} loading={loading} onClick={() => setNonce((n) => n + 1)}>Refresh</Button>}
        />
        <div className="mb-6 flex flex-wrap items-end gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Date range">
            {PRESETS.map(([label, n]) => {
              const on = range.from === indiaDay(n - 1) && range.to === indiaDay(0);
              return <Button key={n} size="sm" variant={on ? "primary" : "secondary"} aria-pressed={on} onClick={() => setRange(lastDays(n))}>{label}</Button>;
            })}
          </div>
          <Input className="!w-40" label="From" type="date" value={range.from} max={range.to} onChange={pick("from")} />
          <Input className="!w-40" label="To" type="date" value={range.to} min={range.from} max={indiaDay(0)} onChange={pick("to")} />
        </div>

        {error && <Notice tone="error" action={<Button size="sm" variant="secondary" onClick={() => setNonce((n) => n + 1)}>Try again</Button>}>{error}</Notice>}
        {!data && loading && <p className="text-ink-muted" role="status">Loading&hellip;</p>}
        {data && (
          <div className={`space-y-6 ${loading ? "opacity-60" : ""}`}>
            {data.cappedDays.length > 0 && (
              <Notice tone="warning" title="Some days are cut short">
                {data.cappedDays.join(", ")} reached the limit of {num(data.dailyCap)} events a day (it protects the free database allowance), so the real numbers were higher.
              </Notice>
            )}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <Stat label="Landed" value={num(t.visitors)} sub="Visitors, counted once a day each" empty={!t.visitors} />
              <Stat label="Likely people" value={num(t.people)} sub={`${pct(t.people, t.visitors)} of visitors`} empty={!t.people} />
              <Stat label="Likely bots" value={num(t.bots)} sub={`${pct(t.bots, t.visitors)} of visitors`} empty={!t.bots} />
              <Stat label="Couldn't tell" value={num(t.unclear)} sub="Left at once without touching the page" empty={!t.unclear} />
              <Stat label="Clicked a button" value={num(t.clickers)} sub={`${pct(t.clickers, t.people)} of likely people`} empty={!t.clickers} />
            </div>

            {!t.visitors ? (
              <EmptyState title="No visits in these dates" description="Visits appear here as soon as someone opens looqstore.com. Pick a wider range if you expected some." />
            ) : (
              <>
                {data.daily.length >= 7 && (
                  <DailyChart
                    title="Visitors per day" data={data.daily} series={SERIES} unit="visitors" emptyHint=""
                    period="picked dates" endLabel={data.to === indiaDay(0) ? "Today" : ""}
                  />
                )}
                <Table
                  title="Buttons clicked" description="Likely bots are left out. A person counts once a day for each button."
                  head={["Button", "People", "Clicks", "Of likely people"]} empty="Nobody has clicked a button in these dates."
                  rows={data.ctas.map((c) => [c.id, CTA_NAMES[c.id] || c.id, num(c.people), num(c.clicks), pct(c.people, t.people)])}
                />
                <div className="grid items-start gap-3 lg:grid-cols-3">
                  <Table title="Came from" head={["Site", "Views"]} empty="No views yet." rows={data.referrers.map((x) => [x.name, x.name || "Direct or unknown", num(x.views)])} />
                  <Table title="Countries" head={["Country", "Views"]} empty="No views yet." rows={data.countries.map((x) => [x.name, x.name || "Unknown", num(x.views)])} />
                  <Table title="Pages" head={["Page", "Views"]} empty="No views yet." rows={data.pages.map((x) => [x.name, x.name, num(x.views)])} />
                </div>
              </>
            )}

            <Card title="How these are counted">
              <ul className="list-disc space-y-1.5 pl-5 text-label text-ink-muted">
                <li><b className="text-ink">Visitors:</b> one person on one day. Someone who comes back on three days counts three times, because nothing is kept to recognise them.</li>
                <li><b className="text-ink">Likely bots</b> are a good guess, not proof.{reasons.length > 0 && ` In these dates: ${reasons.join("; ")}.`}</li>
                <li><b className="text-ink">Likely people</b> show no bot sign and moved, tapped, scrolled, clicked or stayed 10 seconds.</li>
                <li><b className="text-ink">Real bot traffic is higher.</b> Only visits that run the page&rsquo;s JavaScript are counted, and most crawlers never do. Cloudflare&rsquo;s own dashboard (AI Crawl Control) shows those.</li>
                <li>Ad blockers can hide some visits. Your own visits are counted too. Sources, countries and pages leave out likely bots.</li>
              </ul>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
