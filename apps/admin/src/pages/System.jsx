import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowClockwise, SignOut, LockKey, User, EnvelopeSimple, PencilSimple, CaretUp, CaretDown, CaretUpDown, MagnifyingGlass, Storefront, UserPlus, ShoppingBag, CreditCard } from "@phosphor-icons/react";
import { Button, Input } from "@looq-store/shared/ui";
import { API_BASE } from "../lib/api";
import { Brand } from "../components/Shell";
import { Card, Notice, Pill } from "../components/common";
import { Frame } from "../components/auth/AuthFrame";

/**
 * The platform owner's private dashboard, shown on admin.looqstore.com only (see isOwnerDashboard in App.jsx).
 * Sign in with an owner account (email + password, or Google); the old "system_admin" password sign-in still works
 * and can be retired once an owner account is in use. Analytics are read-only; the pricing & offer editor saves.
 */

async function sys(path, { method = "GET", json } = {}) {
  const res = await fetch(`${API_BASE}/api/system${path}`, {
    method, credentials: "include", cache: "no-store",
    headers: { Accept: "application/json", ...(json ? { "Content-Type": "application/json" } : {}) },
    body: json ? JSON.stringify(json) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) {
    const e = new Error(data?.error?.message || `Request failed (${res.status})`);
    e.status = res.status; e.code = data?.error?.code;
    e.retryAfter = Number(data?.error?.details?.retryAfterSeconds ?? res.headers.get("retry-after")) || 0;
    throw e;
  }
  return data?.data ?? data;
}
/** Legacy sign-in (username "system_admin"). Kept so nothing breaks; the owner can retire it later. */
export const systemLogin = (username, password) => sys("/login", { method: "POST", json: { username, password } });
const ownerLogin = (email, password) => sys("/owner/login", { method: "POST", json: { email, password } });

const inr = (minor) => `\u20B9${(Number(minor || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const num = (n) => Number(n || 0).toLocaleString("en-IN");
const date = (iso) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "\u2014");
const dayShort = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const dayLong = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const ago = (sec) => {
  if (!sec) return "never";
  const d = Math.floor(Date.now() / 1000) - sec;
  if (d < 60) return "just now";
  if (d < 3600) return `${Math.floor(d / 60)} min ago`;
  if (d < 86400) return `${Math.floor(d / 3600)} h ago`;
  return `${Math.floor(d / 86400)} d ago`;
};
const STATE = {
  paying: ["success", "Paying"], past_due: ["warning", "Payment due"], ending: ["warning", "Cancelled, still open"],
  ended: ["neutral", "Ended"], unpaid: ["neutral", "Not paid"], free: ["accent", "Free (demo)"],
};
const STATE_ORDER = { paying: 0, past_due: 1, ending: 2, unpaid: 3, ended: 4, free: 5 };

/* ------------------------------------------------------------------ small pieces */

function Stat({ label, value, sub, empty }) {
  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <p className="text-caption text-ink-muted">{label}</p>
      <p className={`mt-1 text-[1.75rem] font-bold leading-tight tabular-nums ${empty ? "text-ink-muted" : "text-ink"}`}>{value}</p>
      {sub && <p className="mt-1 text-caption text-ink-muted">{sub}</p>}
    </div>
  );
}

function Section({ id, title, children, className = "" }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={`scroll-mt-20 ${className}`}>
      <h2 id={`${id}-h`} className="mb-3 text-caption font-semibold uppercase tracking-wide text-ink-muted">{title}</h2>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ charts */

/** Axis maximum: at least 4, then 1/2/5 x 10^n, so a single event never looks like a full-height bar. */
function niceMax(m) {
  if (m <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(m));
  return [1, 2, 4, 5, 10].map((k) => k * pow).find((v) => v >= m);
}

/**
 * Daily bars, one or two series (two = stacked, with a legend). Thin marks, faint gridlines, a date axis, a hover/keyboard
 * tooltip, a label on the peak only, and a table version of the same numbers for screen readers and anyone who prefers one.
 * Zero is drawn as a tiny stub, so an empty chart reads as "nothing happened" and not as "broken".
 */
function DailyChart({ title, data, series, unit, emptyHint }) {
  const totals = data.map((d) => series.reduce((n, s) => n + (d[s.key] || 0), 0));
  const total = totals.reduce((n, x) => n + x, 0);
  const peak = Math.max(0, ...totals);
  const peakAt = totals.indexOf(peak);
  const top = niceMax(peak);
  const [hover, setHover] = useState(null);
  const ref = useRef(null);
  const last = data.length - 1;
  const ticks = [0, Math.round(last * 0.25), Math.round(last * 0.5), Math.round(last * 0.75), last];
  const onKey = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) { e.preventDefault(); setHover((h) => Math.min(last, Math.max(0, (h ?? (step > 0 ? -1 : last + 1)) + step))); }
    else if (e.key === "Home") { e.preventDefault(); setHover(0); }
    else if (e.key === "End") { e.preventDefault(); setHover(last); }
    else if (e.key === "Escape") setHover(null);
  };
  const h = hover !== null ? data[hover] : null;
  const tipLeft = hover === null ? 0 : Math.min(82, Math.max(18, ((hover + 0.5) / data.length) * 100));
  return (
    <Card title={title} description={total ? `Total in the last 30 days: ${num(total)} \u00B7 busiest day ${num(peak)} (${dayShort(data[peakAt].date)})` : `No ${unit} in the last 30 days`}>
      {series.length > 1 && (
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-caption text-ink-muted" aria-label="Legend">
          {series.map((s) => <li key={s.key} className="flex items-center gap-1.5"><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-[3px] ${s.swatch}`} />{s.label}</li>)}
        </ul>
      )}
      <div className="flex gap-2">
        <div className="relative h-40 w-7 text-right text-caption tabular-nums text-ink-muted" aria-hidden="true">
          {[[0, top], [50, top % 2 === 0 ? top / 2 : ""], [100, 0]].map(([p, v]) => <span key={p} className="absolute right-0 -translate-y-1/2 leading-none" style={{ top: `${p}%` }}>{v}</span>)}
        </div>
        <div className="min-w-0 flex-1">
          <div
            ref={ref} tabIndex={0} role="group" onKeyDown={onKey} onFocus={() => hover === null && setHover(last)} onBlur={() => setHover(null)} onMouseLeave={() => setHover(null)}
            aria-label={`${title}, last 30 days. ${num(total)} ${unit} in total. Use the left and right arrow keys to read each day, or open the table below.`}
            className="relative h-40 rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
          >
            {[0, 50, 100].map((p) => <div key={p} aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t border-border/70" style={{ bottom: `${p}%` }} />)}
            <div className="absolute inset-0 flex items-end">
              {data.map((d, i) => (
                <div key={d.date} onMouseEnter={() => setHover(i)} className={`flex h-full flex-1 flex-col justify-end ${hover === i ? "bg-tile" : ""}`}>
                  {totals[i] === 0
                    ? <div aria-hidden="true" className="mx-auto h-[3px] w-[60%] max-w-[10px] rounded-full bg-border" />
                    : (
                      <div className="relative mx-auto flex w-[60%] max-w-[10px] flex-col-reverse" style={{ height: `${(totals[i] / top) * 100}%` }}>
                        {series.map((s, k) => d[s.key] > 0 && (
                          <div key={s.key} className={`w-full ${s.fill} ${k === series.length - 1 ? "rounded-t-[3px]" : ""}`} style={{ height: `${(d[s.key] / totals[i]) * 100}%`, minHeight: 2 }} />
                        ))}
                        {i === peakAt && <span aria-hidden="true" className="absolute -top-5 left-1/2 -translate-x-1/2 text-caption font-semibold tabular-nums text-ink">{num(peak)}</span>}
                      </div>
                    )}
                </div>
              ))}
            </div>
            {total === 0 && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center px-4 text-center">
                <div className="rounded-[10px] bg-surface/90 px-3 py-2"><p className="text-label font-medium text-ink">No {unit} yet</p><p className="text-caption text-ink-muted">{emptyHint}</p></div>
              </div>
            )}
            {h && (
              <div aria-hidden="true" className="pointer-events-none absolute z-10 whitespace-nowrap rounded-[8px] border border-border bg-surface px-2.5 py-1.5 text-caption shadow-float" style={{ left: `${tipLeft}%`, top: -8, transform: "translate(-50%, -100%)" }}>
                <p className="font-semibold text-ink">{dayLong(h.date)}</p>
                {series.map((s) => <p key={s.key} className="flex items-center gap-1.5 text-ink-muted"><span className={`h-2 w-2 rounded-[2px] ${s.swatch}`} />{s.label}: <b className="tabular-nums text-ink">{num(h[s.key])}</b></p>)}
              </div>
            )}
          </div>
          <div className="relative mt-1.5 h-4 text-caption text-ink-muted" aria-hidden="true">
            {ticks.map((i, n) => (
              <span key={i} className="absolute whitespace-nowrap" style={n === 0 ? { left: 0 } : n === ticks.length - 1 ? { right: 0 } : { left: `${((i + 0.5) / data.length) * 100}%`, transform: "translateX(-50%)" }}>
                {n === ticks.length - 1 ? "Today" : dayShort(data[i].date)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{h ? `${dayLong(h.date)}: ${series.map((s) => `${num(h[s.key])} ${s.label}`).join(", ")}` : ""}</p>
      <details className="mt-3">
        <summary className="cursor-pointer rounded text-caption font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">Show as a table</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-[8px] border border-border">
          <table className="w-full text-left text-label">
            <caption className="sr-only">{title}, last 30 days, newest first</caption>
            <thead className="sticky top-0 bg-tile text-caption text-ink-muted"><tr><th scope="col" className="px-3 py-1.5 font-medium">Day</th>{series.map((s) => <th key={s.key} scope="col" className="px-3 py-1.5 text-right font-medium">{s.label}</th>)}</tr></thead>
            <tbody>{[...data].reverse().map((d) => <tr key={d.date} className="border-t border-border"><th scope="row" className="px-3 py-1.5 font-normal text-ink-muted">{dayLong(d.date)}</th>{series.map((s) => <td key={s.key} className="px-3 py-1.5 text-right tabular-nums">{num(d[s.key])}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </Card>
  );
}

const YELLOW = { fill: "bg-accent ring-1 ring-inset ring-ink/60", swatch: "bg-accent ring-1 ring-inset ring-ink/60" };
const BLACK = { fill: "bg-ink", swatch: "bg-ink" };

/* ------------------------------------------------------------------ funnel + activity */

function Funnel({ s }) {
  const f = s.funnel;
  const reached = f.paid30 + f.waitingForPayment + f.abandoned;
  const rows = [
    ["Started a sign-up", f.started30], ["Reached payment", Math.min(reached, f.started30)], ["Paid", f.paid30],
  ];
  const top = Math.max(1, f.started30);
  return (
    <Card title="Sign-up to paid" description="The last 30 days">
      {f.started30 === 0 && f.waitingForEmail + f.waitingForPayment + f.abandoned === 0 ? (
        <p className="rounded-[10px] bg-tile px-4 py-6 text-center text-label text-ink-muted">No sign-ups in the last 30 days. When someone starts one, you will see where they stop.</p>
      ) : (
        <ol className="space-y-3">
          {rows.map(([label, n]) => (
            <li key={label}>
              <div className="flex items-baseline justify-between text-label"><span className="text-ink">{label}</span><b className="tabular-nums text-ink">{num(n)}</b></div>
              <div className="mt-1 h-2 rounded-full bg-tile"><div className="h-2 rounded-full bg-accent ring-1 ring-inset ring-ink/60" style={{ width: `${n ? Math.max(4, (n / top) * 100) : 0}%` }} /></div>
            </li>
          ))}
        </ol>
      )}
      <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-3 text-caption text-ink-muted">
        <div><dt>Waiting for email</dt><dd className="text-label font-semibold tabular-nums text-ink">{num(f.waitingForEmail)}</dd></div>
        <div><dt>Waiting to pay</dt><dd className="text-label font-semibold tabular-nums text-ink">{num(f.waitingForPayment)}</dd></div>
        <div><dt>Abandoned</dt><dd className="text-label font-semibold tabular-nums text-ink">{num(f.abandoned)}</dd></div>
      </dl>
      <p className="mt-3 text-caption text-ink-muted">Sign-ups that never finish are deleted after about a day, so the conversion rate can read a little better than it is.</p>
    </Card>
  );
}

const FEED_ICON = { shop: Storefront, signup: UserPlus, order: ShoppingBag, payment: CreditCard };
function Activity({ items }) {
  return (
    <Card title="Recent activity" description="Newest first" bodyClassName="p-0">
      {items.length === 0 ? (
        <p className="m-5 rounded-[10px] bg-tile px-4 py-6 text-center text-label text-ink-muted">Nothing yet. New sign-ups, shops, orders and payments show up here as they happen.</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((a, i) => {
            const Icon = FEED_ICON[a.kind] || Storefront;
            return (
              <li key={`${a.kind}-${a.at}-${i}`} className="flex items-start gap-3 px-5 py-2.5">
                <span aria-hidden="true" className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-soft text-ink"><Icon size={15} /></span>
                <p className="min-w-0 flex-1 text-label text-ink [overflow-wrap:anywhere]">{a.text}</p>
                <time className="shrink-0 text-caption text-ink-muted" dateTime={new Date(a.at * 1000).toISOString()}>{ago(a.at)}</time>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ shops table */

const COLS = [
  { key: "slug", label: "Shop", get: (x) => x.slug },
  { key: "owner", label: "Owner email", get: (x) => (x.owner || "").toLowerCase() },
  { key: "state", label: "State", get: (x) => STATE_ORDER[x.state] ?? 9 },
  { key: "payments", label: "Payments", right: true, get: (x) => x.payments },
  { key: "paidUntil", label: "Paid until", get: (x) => x.paidUntil || 0 },
  { key: "orders", label: "Orders", right: true, get: (x) => x.orders },
  { key: "customers", label: "Customers", right: true, get: (x) => x.customers },
  { key: "lastLoginAt", label: "Last sign-in", get: (x) => x.lastLoginAt || 0 },
  { key: "createdAt", label: "Created", get: (x) => Date.parse(x.createdAt) || 0 },
];

function ShopsTable({ shops }) {
  const [sort, setSort] = useState({ key: "createdAt", dir: "desc" });
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const col = COLS.find((c) => c.key === sort.key);
    const needle = q.trim().toLowerCase();
    const list = needle ? shops.filter((x) => `${x.slug} ${x.name} ${x.owner || ""}`.toLowerCase().includes(needle)) : shops;
    return [...list].sort((a, b) => {
      const A = col.get(a), B = col.get(b);
      const c = typeof A === "string" ? A.localeCompare(B) : A - B;
      return (sort.dir === "asc" ? c : -c) || a.slug.localeCompare(b.slug);
    });
  }, [shops, sort, q]);
  const toggle = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "slug" || key === "owner" ? "asc" : "desc" }));
  return (
    <Card
      title="Shops" description={`${num(shops.length)} in total${q ? ` \u00B7 ${num(rows.length)} match` : ""}`} bodyClassName="p-0"
      action={(
        <label className="relative block w-40 sm:w-60">
          <span className="sr-only">Search shops</span>
          <MagnifyingGlass size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search shop or email" className="h-9 w-full rounded-pill border border-border bg-surface pl-9 pr-3 text-label text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink" />
        </label>
      )}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1040px] text-left text-label">
          <caption className="sr-only">Every shop. Use the column buttons to sort.</caption>
          <thead className="border-b border-border text-caption text-ink-muted">
            <tr>
              {COLS.map((c) => {
                const on = sort.key === c.key;
                const Caret = !on ? CaretUpDown : sort.dir === "asc" ? CaretUp : CaretDown;
                return (
                  <th key={c.key} scope="col" aria-sort={on ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className={`px-4 py-2.5 font-medium ${c.right ? "text-right" : ""}`}>
                    <button type="button" onClick={() => toggle(c.key)} className={`inline-flex items-center gap-1 rounded font-medium hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${on ? "text-ink" : ""}`}>
                      {c.label}<Caret size={12} weight={on ? "bold" : "regular"} aria-hidden="true" />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => {
              const [tone, label] = STATE[x.state] || ["neutral", x.state];
              return (
                <tr key={x.slug} className="border-b border-border last:border-0">
                  <th scope="row" className="px-4 py-3 text-left font-normal"><p className="font-semibold text-ink">{x.slug}</p><p className="text-caption text-ink-muted">{x.name}</p></th>
                  <td className="px-4 py-3 text-ink-muted [overflow-wrap:anywhere]">{x.owner || "\u2014"}</td>
                  <td className="px-4 py-3"><Pill tone={tone}>{label}</Pill></td>
                  <td className="px-4 py-3 text-right tabular-nums">{x.state === "free" ? "\u2014" : num(x.payments)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{x.paidUntil && x.state !== "free" ? date(new Date(x.paidUntil * 1000).toISOString()) : "\u2014"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{num(x.orders)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{num(x.customers)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{ago(x.lastLoginAt)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{date(x.createdAt)}</td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={COLS.length} className="px-4 py-10 text-center text-ink-muted">{shops.length ? "No shop matches that search." : "No shops yet. They appear here the moment someone opens one."}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ pricing */

const toLocalInput = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);
const toForm = (c) => ({ priceUsd: String(c.priceUsd), compareAtUsd: c.compareAtUsd == null ? "" : String(c.compareAtUsd), compareAtInr: c.compareAtInr == null ? "" : String(c.compareAtInr), active: c.promo.active, label: c.promo.label, endsAt: toLocalInput(c.promo.endsAt) });

/** Seasonal offer + standard price shown on looqstore.com. The amount charged never changes here. EDITABLE: change a field, press Save. */
function PricingPanel() {
  const [data, setData] = useState(null);
  const [f, setF] = useState(null);
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const load = useCallback(async () => {
    try { const d = await sys("/pricing"); setData(d); const form = toForm(d.config); setF(form); setSaved(form); }
    catch (e) { setMsg({ tone: "error", text: e.message }); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const head = (
    <span className="flex items-center gap-2"><PencilSimple size={18} aria-hidden="true" />Pricing &amp; offer</span>
  );
  if (!f) return <Card title={head} className="border-t-4 border-t-accent">{msg ? <Notice tone="error">{msg.text}</Notice> : <p className="text-ink-muted">Loading&hellip;</p>}</Card>;
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  const set = (k) => (e) => { setMsg(null); setF((x) => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value })); };
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    try {
      await sys("/pricing", { method: "PUT", json: {
        priceUsd: Number(f.priceUsd), compareAtUsd: f.compareAtUsd === "" ? null : Number(f.compareAtUsd), compareAtInr: f.compareAtInr === "" ? null : Math.round(Number(f.compareAtInr)),
        promo: { active: f.active, label: f.label.trim(), endsAt: fromLocalInput(f.endsAt) },
      } });
      await load(); setMsg({ tone: "success", text: "Saved. looqstore.com shows it within 5 minutes." });
    } catch (err) { setMsg({ tone: "error", text: err.message }); }
    finally { setBusy(false); }
  };
  const pv = data?.preview || {};
  const show = (p) => p ? <span>{p.compareAt ? <s className="mr-1.5 text-ink-muted">{p.symbol}{p.compareAt}</s> : null}<b className="text-ink">{p.symbol}{p.price}</b> /month</span> : "\u2014";
  return (
    <Card
      title={head}
      description={`Edit any field, then press Save. This is what the pricing on looqstore.com shows. Every shop is charged \u20B9${data.chargedInr} a month; this doesn't change that.`}
      action={<Pill tone={dirty ? "warning" : "accent"}>{dirty ? "Unsaved changes" : "Editable"}</Pill>}
      className="border-t-4 border-t-accent"
    >
      <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-border bg-tile px-4 py-3 md:col-span-2">
          <input type="checkbox" className="h-5 w-5 accent-ink" checked={f.active} onChange={set("active")} />
          <span className="text-label font-semibold text-ink">Show a seasonal offer</span>
          <span className="text-caption text-ink-muted">{f.active ? "On: visitors see the badge and the struck-through price." : "Off: only the standard price shows."}</span>
        </label>
        <Input label="Offer label" value={f.label} onChange={set("label")} maxLength={60} hint="Shown as a badge, e.g. Christmas & New Year offer" />
        <Input label="Offer ends" type="datetime-local" value={f.endsAt} onChange={set("endsAt")} hint="The offer disappears on its own after this" />
        <Input label="Regular price in India (₹, struck through)" inputMode="numeric" value={f.compareAtInr} onChange={set("compareAtInr")} hint={`Must be above ₹${data.chargedInr}. Leave empty for none.`} />
        <Input label="Standard price outside India (US$)" inputMode="decimal" value={f.priceUsd} onChange={set("priceUsd")} hint="Converted to the visitor's currency" />
        <Input label="Regular price outside India (US$, struck through)" inputMode="decimal" value={f.compareAtUsd} onChange={set("compareAtUsd")} hint="Leave empty for none" />
        <div className="rounded-card border border-border bg-tile p-4 text-label md:col-span-2">
          <p className="mb-2 font-semibold text-ink">Live on looqstore.com now (saved values)</p>
          <ul className="space-y-1 text-ink-muted"><li>India: {show(pv.IN)}</li><li>United States: {show(pv.US)}</li><li>United Kingdom: {show(pv.GB)}</li></ul>
        </div>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <Button type="submit" loading={busy} disabled={!dirty} disabledReason="Change a field first">Save pricing</Button>
          <Button type="button" variant="secondary" disabled={!dirty || busy} onClick={() => { setF(saved); setMsg(null); }}>Discard changes</Button>
          <span aria-live="polite">{msg && <span className={msg.tone === "error" ? "text-danger" : "text-success"}>{msg.text}</span>}</span>
        </div>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------------ sign-in */

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.8-2.1 5.2-4.5 6.8l7.3 5.7c4.3-4 6.9-9.9 6.9-17z" />
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.9 2.3-8.6 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}
const OWNER_ERRORS = {
  not_allowed: "That Google account isn't set up as an owner of this dashboard.",
  google_failed: "Google sign-in didn't complete. Please try again.",
  google_cancelled: "Google sign-in was cancelled.",
  google_unavailable: "Google sign-in isn't set up on this server.",
};

function SignIn({ onDone }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [legacy, setLegacy] = useState({ user: "system_admin", pass: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => {
    const code = new URLSearchParams(window.location.search).get("owner_error");
    return code ? OWNER_ERRORS[code] || "Couldn't sign you in. Please try again." : "";
  });
  useEffect(() => { if (window.location.search.includes("owner_error")) window.history.replaceState(null, "", window.location.pathname); }, []);
  const fail = (err, what) => setError(err.status === 429 ? `Too many attempts. Try again in ${Math.ceil((err.retryAfter || 900) / 60)} minutes.`
    : err.status === 401 ? `That ${what} don't match.` : err.status === 503 ? "The owner dashboard isn't set up on this server." : "Couldn't sign in. Please try again.");
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try { await ownerLogin(email.trim(), password); onDone(); } catch (err) { fail(err, "email and password"); } finally { setBusy(false); }
  };
  const submitLegacy = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try { await systemLogin(legacy.user.trim(), legacy.pass); onDone(); } catch (err) { fail(err, "username and password"); } finally { setBusy(false); }
  };
  return (
    <Frame>
      <Brand />
      <h1 className="mt-8 text-display">Platform owner</h1>
      <p className="mt-2 text-body text-ink-muted">Sign in to see every shop, sign-up and payment.</p>
      <div aria-live="polite">{error && <Notice tone="error" className="mt-5">{error}</Notice>}</div>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        <Input label="Email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus value={email} onChange={(e) => setEmail(e.target.value)} prefix={<EnvelopeSimple size={18} aria-hidden="true" />} />
        <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} prefix={<LockKey size={18} aria-hidden="true" />} />
        <Button type="submit" size="lg" fullWidth loading={busy} disabled={!email || !password}>Sign in</Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-caption text-ink-muted" aria-hidden="true"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
      <a href={`${API_BASE}/api/system/google/start`} className="flex h-12 w-full items-center justify-center gap-2.5 rounded-[12px] border border-border bg-surface text-label font-semibold text-ink transition-colors hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
        <GoogleG /> Sign in with Google
      </a>
      {/* The original username + password sign-in, kept working. It can be retired once an owner account is in use. */}
      <details className="mt-6 text-label">
        <summary className="cursor-pointer rounded text-caption text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">Use the older username sign-in</summary>
        <form onSubmit={submitLegacy} className="mt-3 flex flex-col gap-3">
          <Input label="Username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={legacy.user} onChange={(e) => setLegacy((x) => ({ ...x, user: e.target.value }))} prefix={<User size={18} aria-hidden="true" />} />
          <Input label="Password" type="password" autoComplete="current-password" value={legacy.pass} onChange={(e) => setLegacy((x) => ({ ...x, pass: e.target.value }))} prefix={<LockKey size={18} aria-hidden="true" />} />
          <Button type="submit" variant="secondary" fullWidth loading={busy} disabled={!legacy.pass}>Sign in</Button>
        </form>
      </details>
    </Frame>
  );
}

/* ------------------------------------------------------------------ dashboard */

function Dashboard({ who, onSignOut }) {
  const [s, setS] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async (fresh = false) => {
    setLoading(true); setError("");
    try { setS(await sys(`/stats${fresh ? "?fresh=1" : ""}`)); }
    catch (e) { if (e.status === 401) onSignOut(); else setError(e.message); }
    finally { setLoading(false); }
  }, [onSignOut]);
  useEffect(() => { load(); }, [load]);
  const signOut = async () => { await sys("/logout", { method: "POST" }).catch(() => {}); onSignOut(); };
  const shops = useMemo(() => s?.shopList ?? [], [s]);
  const r = s?.revenue, f = s?.funnel, ch = s?.churn;

  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Brand className="hidden sm:flex" /><Pill tone="accent">Owner dashboard</Pill>
            <nav aria-label="Sections" className="ml-2 hidden items-center gap-4 text-label text-ink-muted md:flex">
              {[["overview", "Overview"], ["charts", "Charts"], ["shops", "Shops"], ["pricing", "Pricing"]].map(([id, t]) => <a key={id} href={`#${id}`} className="rounded hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">{t}</a>)}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            {who && <span className="hidden max-w-[16rem] truncate text-caption text-ink-muted lg:inline" title={who}>{who}</span>}
            <Button variant="secondary" size="sm" onClick={() => load(true)} loading={loading} icon={ArrowClockwise}>Refresh</Button>
            <Button variant="ghost" size="sm" onClick={signOut} icon={SignOut}>Sign out</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <h1 className="text-display">looq store overview</h1>
        <p className="mt-1 text-body text-ink-muted">{s ? `Updated ${new Date(s.generatedAt).toLocaleString("en-IN")}` : "Loading\u2026"}</p>
        {error && <Notice tone="error" className="mt-5" action={<Button size="sm" variant="secondary" onClick={() => load(true)}>Try again</Button>}>{error}</Notice>}
        {s && (
          <>
            <div id="overview" className="scroll-mt-20 space-y-6 pt-6">
              <Section id="money" title="Money">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <Stat label="Paying shops" value={num(s.shops.paying)} sub={`${num(s.shops.past_due)} payment due \u00B7 ${num(s.shops.ending + s.shops.ended)} cancelled`} />
                  <Stat label="Monthly recurring revenue" value={inr(r.mrrMinor)} sub={`${inr(s.priceMinor)} \u00D7 ${num(s.shops.paying)} shops, before GST`} empty={!r.mrrMinor} />
                  <Stat label="Collected so far" value={inr(r.collectedMinor)} sub={`${num(r.payments)} payments \u00B7 ${r.collectedExact ? "from Razorpay invoices" : "estimate"}`} empty={!r.collectedMinor} />
                  <Stat label="Average per paying shop" value={r.avgPerPaidShopMinor == null ? "\u2014" : inr(r.avgPerPaidShopMinor)} sub={r.avgPerPaidShopMinor == null ? "Shows once a shop has paid" : "Collected \u00F7 shops that have paid"} empty={r.avgPerPaidShopMinor == null} />
                </div>
              </Section>
              <Section id="growth" title="Growth">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <Stat label="Shops created" value={num(s.shops.total - s.shops.free)} sub={`${num(s.newShops.d7)} this week \u00B7 ${num(s.newShops.d30)} in 30 days`} />
                  <Stat label="Sign-ups (30 days)" value={num(s.signups.d30)} sub={`${num(s.signups.d1)} today \u00B7 ${num(s.signups.d7)} this week`} />
                  <Stat label="Sign-up to paid" value={f.conversionPct == null ? "\u2014" : `${f.conversionPct}%`} sub={f.conversionPct == null ? "No sign-ups in 30 days yet" : `${num(f.paid30)} paid of ${num(f.started30)} started`} empty={f.conversionPct == null} />
                  <Stat label="Abandoned checkouts" value={num(f.abandoned)} sub={`${num(f.waitingForPayment)} still waiting to pay \u00B7 ${num(f.waitingForEmail)} to confirm email`} empty={!f.abandoned} />
                </div>
              </Section>
              <Section id="usage" title="Usage and retention">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <Stat label="Owner sign-ins (7 days)" value={num(s.logins.owners.d7)} sub={`${num(s.logins.owners.d1)} today \u00B7 ${num(s.logins.owners.unique30)} owners in 30 days`} />
                  <Stat label="Shopper sign-ins (7 days)" value={num(s.logins.shoppers.d7)} sub={`${num(s.logins.shoppers.d1)} today \u00B7 ${num(s.logins.shoppers.unique30)} shoppers in 30 days`} />
                  <Stat label="Orders across shops" value={num(s.totals.orders)} sub={`${num(s.totals.customers)} shoppers have signed up`} />
                  <Stat label="Churn" value={ch.ratePct == null ? "\u2014" : `${ch.ratePct}%`} sub={ch.ratePct == null ? "No paying shop yet, so nothing to lose" : `${num(ch.churned)} of ${num(ch.everPaid)} paying shops cancelled`} empty={ch.ratePct == null} />
                </div>
              </Section>
            </div>

            <Section id="charts" title="Last 30 days" className="mt-8">
              {s.daily.reduce((n, d) => n + d.signups + d.newShops + d.orders + d.ownerLogins + d.shopperLogins, 0) < 40 && (
                <p className="-mt-1 mb-3 text-label text-ink-muted">Early days: there are only a few events so far, so the bars are short. The scale grows with the numbers.</p>
              )}
              <div className="grid gap-3 lg:grid-cols-2">
                <DailyChart title="Sign-ups per day" data={s.daily} series={[{ key: "signups", label: "Sign-ups", ...YELLOW }]} unit="sign-ups" emptyHint="Bars appear on the day someone starts a sign-up." />
                <DailyChart title="New shops per day" data={s.daily} series={[{ key: "newShops", label: "New shops", ...YELLOW }]} unit="new shops" emptyHint="Bars appear on the day a shop opens." />
                <DailyChart title="Sign-ins per day" data={s.daily} series={[{ key: "ownerLogins", label: "Shop owners", ...YELLOW }, { key: "shopperLogins", label: "Shoppers", ...BLACK }]} unit="sign-ins" emptyHint="Counted since 22 Dec 2026." />
                <DailyChart title="Orders per day" data={s.daily} series={[{ key: "orders", label: "Orders", ...YELLOW }]} unit="orders" emptyHint="Orders placed in paying shops (the demo shop is left out)." />
              </div>
            </Section>

            <div className="mt-8 grid gap-3 lg:grid-cols-2">
              <Funnel s={s} />
              <Activity items={s.activity} />
            </div>

            <Section id="shops" title="Shops" className="mt-8"><ShopsTable shops={shops} /></Section>
            <Section id="pricing" title="Pricing and offers" className="mt-8"><PricingPanel /></Section>

            <details className="mt-8 rounded-card border border-border bg-surface p-4">
              <summary className="cursor-pointer rounded text-label font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">All daily numbers in one table</summary>
              <div className="mt-3 max-h-96 overflow-auto">
                <table className="w-full min-w-[620px] text-left text-label">
                  <caption className="sr-only">Daily numbers for the last 30 days, newest first</caption>
                  <thead className="sticky top-0 bg-surface text-caption text-ink-muted"><tr><th scope="col" className="py-1.5 font-medium">Day</th>{["Sign-ups", "New shops", "Owner sign-ins", "Shopper sign-ins", "Orders", "New shoppers"].map((h) => <th key={h} scope="col" className="py-1.5 text-right font-medium">{h}</th>)}</tr></thead>
                  <tbody>{[...s.daily].reverse().map((d) => <tr key={d.date} className="border-t border-border"><th scope="row" className="py-1.5 font-normal text-ink-muted">{dayLong(d.date)}</th>{[d.signups, d.newShops, d.ownerLogins, d.shopperLogins, d.orders, d.customers].map((n, i) => <td key={i} className="py-1.5 text-right tabular-nums">{n}</td>)}</tr>)}</tbody>
                </table>
              </div>
            </details>
            <p className="mt-4 text-caption text-ink-muted">Days run on India time. Sign-ins are counted from 22 Dec 2026 (earlier ones only where the session was still open). Sign-ups list people who started but haven't finished; finished ones appear as shops. The demo shop is left out of the money, shop and order numbers.</p>
          </>
        )}
      </main>
    </div>
  );
}

export default function System() {
  const [state, setState] = useState("checking"); // checking | in | out
  const [who, setWho] = useState("");
  const out = useCallback(() => setState("out"), []);
  const check = useCallback(() => sys("/me").then((m) => { setWho(m?.username || ""); setState("in"); }, () => setState("out")), []);
  useEffect(() => { check(); }, [check]);
  useEffect(() => { document.title = "Owner \u00B7 looq store"; }, []);
  if (state === "checking") return <div className="grid min-h-dvh place-items-center text-ink-muted" role="status">Loading&hellip;</div>;
  if (state === "out") return <SignIn onDone={check} />;
  return <Dashboard who={who} onSignOut={out} />;
}
