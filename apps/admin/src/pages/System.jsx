import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowClockwise, SignOut, LockKey, User } from "@phosphor-icons/react";
import { Button, Input } from "@looq-store/shared/ui";
import { API_BASE } from "../lib/api";
import { Brand } from "../components/Shell";
import { Card, Notice, Pill } from "../components/common";
import { Frame } from "../components/auth/AuthFrame";

/**
 * The platform owner's private dashboard (username "system_admin"). Only this page is shown to that account:
 * sign-ups, sign-ins, shops, subscriptions and revenue across every shop. Read-only.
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
export const systemLogin = (username, password) => sys("/login", { method: "POST", json: { username, password } });

const inr = (minor) => `\u20B9${(Number(minor || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const num = (n) => Number(n || 0).toLocaleString("en-IN");
const date = (iso) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
const ago = (sec) => {
  if (!sec) return "never";
  const d = Math.floor(Date.now() / 1000) - sec;
  if (d < 3600) return `${Math.max(1, Math.floor(d / 60))} min ago`;
  if (d < 86400) return `${Math.floor(d / 3600)} h ago`;
  return `${Math.floor(d / 86400)} d ago`;
};
const STATE = {
  paying: ["success", "Paying"], past_due: ["warning", "Payment due"], ending: ["warning", "Cancelled, still open"],
  ended: ["neutral", "Ended"], unpaid: ["neutral", "Not paid"], free: ["accent", "Free (demo)"],
};

function Stat({ label, value, sub }) {
  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <p className="text-caption text-ink-muted">{label}</p>
      <p className="mt-1 text-[1.75rem] font-bold leading-tight tabular-nums text-ink">{value}</p>
      {sub && <p className="mt-1 text-caption text-ink-muted">{sub}</p>}
    </div>
  );
}

/** One series per chart: thin bars, rounded tops on the baseline, a hover tooltip per day. */
function DailyBars({ title, data, field, unit }) {
  const max = Math.max(1, ...data.map((d) => d[field]));
  const total = data.reduce((n, d) => n + d[field], 0);
  const [hover, setHover] = useState(null);
  const h = hover !== null ? data[hover] : null;
  return (
    <Card title={title} description={`${num(total)} ${unit} in the last 30 days`}>
      <div className="relative">
        <div className="flex h-32 items-end gap-[2px]" role="img" aria-label={`${title}: ${num(total)} ${unit} in 30 days`}>
          {data.map((d, i) => (
            <div key={d.date} className="flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={-1}>
              <div className={`w-full rounded-t-[4px] ${hover === i ? "bg-ink" : "bg-ink/70"}`} style={{ height: `${d[field] ? Math.max(4, (d[field] / max) * 100) : 0}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-1 h-px bg-border" />
        <div className="mt-1 flex justify-between text-caption text-ink-muted"><span>{date(data[0]?.date)}</span><span>Today</span></div>
        {h && (
          <div className="pointer-events-none absolute -top-2 right-0 rounded-[8px] border border-border bg-surface px-2.5 py-1.5 text-caption shadow-sm">
            <span className="text-ink-muted">{date(h.date)}: </span><b className="tabular-nums text-ink">{num(h[field])}</b> {unit}
          </div>
        )}
      </div>
    </Card>
  );
}

const toLocalInput = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);

/** Seasonal offer + standard price shown on looqstore.com. The amount charged never changes here. */
function PricingPanel() {
  const [data, setData] = useState(null);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const load = useCallback(async () => {
    try { const d = await sys("/pricing"); setData(d); const c = d.config; setF({ priceUsd: String(c.priceUsd), compareAtUsd: c.compareAtUsd == null ? "" : String(c.compareAtUsd), compareAtInr: c.compareAtInr == null ? "" : String(c.compareAtInr), active: c.promo.active, label: c.promo.label, endsAt: toLocalInput(c.promo.endsAt) }); }
    catch (e) { setMsg({ tone: "error", text: e.message }); }
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!f) return <Card title="Pricing & offer" className="mt-6">{msg ? <Notice tone="error">{msg.text}</Notice> : <p className="text-ink-muted">Loading…</p>}</Card>;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    try {
      await sys("/pricing", { method: "PUT", json: {
        priceUsd: Number(f.priceUsd), compareAtUsd: f.compareAtUsd === "" ? null : Number(f.compareAtUsd), compareAtInr: f.compareAtInr === "" ? null : Math.round(Number(f.compareAtInr)),
        promo: { active: f.active, label: f.label.trim(), endsAt: fromLocalInput(f.endsAt) },
      } });
      setMsg({ tone: "success", text: "Saved. looqstore.com shows it within 5 minutes." }); await load();
    } catch (err) { setMsg({ tone: "error", text: err.message }); }
    finally { setBusy(false); }
  };
  const pv = data?.preview || {};
  const show = (p) => p ? <span>{p.compareAt ? <s className="mr-1.5 text-ink-muted">{p.symbol}{p.compareAt}</s> : null}<b className="text-ink">{p.symbol}{p.price}</b> /month</span> : "—";
  return (
    <Card title="Pricing & offer" description={`What looqstore.com shows. Every shop is charged ₹${data.chargedInr} a month; this doesn't change that.`} className="mt-6">
      <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
        <label className="flex items-center gap-3 md:col-span-2"><input type="checkbox" className="h-5 w-5" checked={f.active} onChange={set("active")} /> <span className="text-label font-semibold text-ink">Show a seasonal offer</span></label>
        <Input label="Offer label" value={f.label} onChange={set("label")} maxLength={60} hint="Shown as a badge, e.g. Christmas & New Year offer" />
        <Input label="Offer ends" type="datetime-local" value={f.endsAt} onChange={set("endsAt")} hint="The offer disappears on its own after this" />
        <Input label="Regular price in India (₹, struck through)" inputMode="numeric" value={f.compareAtInr} onChange={set("compareAtInr")} hint={`Must be above ₹${data.chargedInr}. Leave empty for none.`} />
        <Input label="Standard price outside India (US$)" inputMode="decimal" value={f.priceUsd} onChange={set("priceUsd")} hint="Converted to the visitor's currency" />
        <Input label="Regular price outside India (US$, struck through)" inputMode="decimal" value={f.compareAtUsd} onChange={set("compareAtUsd")} hint="Leave empty for none" />
        <div className="rounded-card border border-border bg-tile p-4 text-label md:col-span-2">
          <p className="mb-2 font-semibold text-ink">Live preview (saved values)</p>
          <ul className="space-y-1 text-ink-muted"><li>India: {show(pv.IN)}</li><li>United States: {show(pv.US)}</li><li>United Kingdom: {show(pv.GB)}</li></ul>
        </div>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <Button type="submit" loading={busy}>Save pricing</Button>
          <span aria-live="polite">{msg && <span className={msg.tone === "error" ? "text-danger" : "text-success"}>{msg.text}</span>}</span>
        </div>
      </form>
    </Card>
  );
}

function SignIn({ onDone }) {
  const [username, setUsername] = useState("system_admin");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { await systemLogin(username.trim(), password); onDone(); }
    catch (err) {
      setError(err.status === 429 ? `Too many attempts. Try again in ${Math.ceil((err.retryAfter || 900) / 60)} minutes.`
        : err.status === 401 ? "That username and password don't match." : err.status === 503 ? "The owner dashboard isn't set up on this server." : "Couldn't sign in. Please try again.");
    } finally { setBusy(false); }
  };
  return (
    <Frame>
      <Brand />
      <h1 className="mt-8 text-display">Platform owner</h1>
      <p className="mt-2 text-body text-ink-muted">Sign in to see every shop, sign-up and payment.</p>
      <div aria-live="polite">{error && <Notice tone="error" className="mt-5">{error}</Notice>}</div>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        <Input label="Username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} prefix={<User size={18} aria-hidden="true" />} />
        <Input label="Password" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} prefix={<LockKey size={18} aria-hidden="true" />} />
        <Button type="submit" size="lg" fullWidth loading={busy} disabled={!password}>Sign in</Button>
      </form>
    </Frame>
  );
}

function Dashboard({ onSignOut }) {
  const [s, setS] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setS(await sys("/stats")); }
    catch (e) { if (e.status === 401) onSignOut(); else setError(e.message); }
    finally { setLoading(false); }
  }, [onSignOut]);
  useEffect(() => { load(); }, [load]);
  const signOut = async () => { await sys("/logout", { method: "POST" }).catch(() => {}); onSignOut(); };
  const shops = useMemo(() => s?.shopList ?? [], [s]);

  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-10 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3"><Brand className="hidden sm:flex" /><Pill tone="accent">Owner dashboard</Pill></div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={load} loading={loading} icon={ArrowClockwise}>Refresh</Button>
            <Button variant="ghost" size="sm" onClick={signOut} icon={SignOut}>Sign out</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <h1 className="text-display">looq store overview</h1>
        <p className="mt-1 text-body text-ink-muted">{s ? `Updated ${new Date(s.generatedAt).toLocaleString("en-IN")}` : "Loading…"}</p>
        {error && <Notice tone="error" className="mt-5" action={<Button size="sm" variant="secondary" onClick={load}>Try again</Button>}>{error}</Notice>}
        {s && (
          <>
            <section aria-label="Money" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Paying shops" value={num(s.shops.paying)} sub={`${num(s.shops.past_due)} payment due · ${num(s.shops.ending + s.shops.ended)} cancelled`} />
              <Stat label="Monthly recurring revenue" value={inr(s.revenue.mrrMinor)} sub={`${inr(s.priceMinor)} × ${num(s.shops.paying)} shops, before GST`} />
              <Stat label="Collected so far" value={inr(s.revenue.collectedMinor)} sub={`${num(s.revenue.payments)} payments · ${s.revenue.collectedExact ? "from Razorpay invoices" : "estimate"}`} />
              <Stat label="Shops created" value={num(s.shops.total - s.shops.free)} sub={`${num(s.newShops.d7)} this week · ${num(s.shops.unpaid)} not paid`} />
            </section>
            <section aria-label="People" className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Sign-ups (30 days)" value={num(s.signups.d30)} sub={`${num(s.signups.d1)} today · ${num(s.signups.d7)} this week`} />
              <Stat label="Waiting to pay" value={num(s.signups.waitingForPayment)} sub={`${num(s.signups.waitingForEmail)} haven't confirmed their email`} />
              <Stat label="Owner sign-ins (7 days)" value={num(s.logins.owners.d7)} sub={`${num(s.logins.owners.d1)} today · ${num(s.logins.owners.unique30)} owners in 30 days`} />
              <Stat label="Shopper sign-ins (7 days)" value={num(s.logins.shoppers.d7)} sub={`${num(s.logins.shoppers.d1)} today · ${num(s.logins.shoppers.unique30)} shoppers in 30 days`} />
            </section>
            <section className="mt-6 grid gap-3 lg:grid-cols-2">
              <DailyBars title="Sign-ins per day" data={s.daily} field="logins" unit="sign-ins" />
              <DailyBars title="Sign-ups per day" data={s.daily} field="signups" unit="sign-ups" />
            </section>
            <PricingPanel />
            <Card title="Shops" description={`${num(shops.length)} in total`} className="mt-6" bodyClassName="p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-label">
                  <thead className="border-b border-border text-caption text-ink-muted">
                    <tr><th className="px-4 py-2.5 font-medium">Shop</th><th className="px-4 py-2.5 font-medium">Owner</th><th className="px-4 py-2.5 font-medium">Plan</th><th className="px-4 py-2.5 text-right font-medium">Payments</th><th className="px-4 py-2.5 text-right font-medium">Orders</th><th className="px-4 py-2.5 font-medium">Last sign-in</th><th className="px-4 py-2.5 font-medium">Created</th></tr>
                  </thead>
                  <tbody>
                    {shops.map((x) => {
                      const [tone, label] = STATE[x.state] || ["neutral", x.state];
                      return (
                        <tr key={x.slug} className="border-b border-border last:border-0">
                          <td className="px-4 py-3"><p className="font-semibold text-ink">{x.name}</p><p className="text-caption text-ink-muted">{x.slug}</p></td>
                          <td className="px-4 py-3 text-ink-muted [overflow-wrap:anywhere]">{x.owner || "—"}</td>
                          <td className="px-4 py-3"><Pill tone={tone}>{label}</Pill>{x.paidUntil && x.state !== "free" ? <p className="mt-1 text-caption text-ink-muted">until {date(new Date(x.paidUntil * 1000).toISOString())}</p> : null}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{num(x.payments)}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{num(x.orders)}</td>
                          <td className="px-4 py-3 text-ink-muted">{ago(x.lastLoginAt)}</td>
                          <td className="px-4 py-3 text-ink-muted">{date(x.createdAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
            <details className="mt-6 rounded-card border border-border bg-surface p-4">
              <summary className="cursor-pointer text-label font-semibold text-ink">Daily numbers (table)</summary>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-label">
                  <thead className="text-caption text-ink-muted"><tr><th className="py-1.5 font-medium">Day</th><th className="py-1.5 text-right font-medium">Sign-ins</th><th className="py-1.5 text-right font-medium">Sign-ups</th><th className="py-1.5 text-right font-medium">New shops</th></tr></thead>
                  <tbody>{[...s.daily].reverse().map((d) => <tr key={d.date} className="border-t border-border"><td className="py-1.5">{date(d.date)}</td><td className="py-1.5 text-right tabular-nums">{d.logins}</td><td className="py-1.5 text-right tabular-nums">{d.signups}</td><td className="py-1.5 text-right tabular-nums">{d.newShops}</td></tr>)}</tbody>
                </table>
              </div>
            </details>
            <p className="mt-4 text-caption text-ink-muted">Sign-ins are counted from 22 Dec 2026 (earlier ones only where the session was still open). Sign-ups list people who started but haven't finished; finished ones appear as shops.</p>
          </>
        )}
      </main>
    </div>
  );
}

export default function System() {
  const [state, setState] = useState("checking"); // checking | in | out
  const out = useCallback(() => setState("out"), []);
  useEffect(() => { sys("/me").then(() => setState("in"), () => setState("out")); }, []);
  useEffect(() => { document.title = "Owner · looq store"; }, []);
  if (state === "checking") return <div className="grid min-h-dvh place-items-center text-ink-muted" role="status">Loading…</div>;
  if (state === "out") return <SignIn onDone={() => setState("in")} />;
  return <Dashboard onSignOut={out} />;
}
