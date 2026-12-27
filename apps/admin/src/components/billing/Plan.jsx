// The Hosted plan, three ways: a full-page "start your trial" step before the shop can sell (PlanGate), a slim banner in the
// shell while on trial / when a charge is failing (PlanBanner), and the "Plan & billing" settings page (PlanPage).
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle, CreditCard, LockKey, ShieldCheck, SignOut } from "@phosphor-icons/react";
import { Button, toast } from "@looq-store/shared/ui";
import { api } from "../../lib/api";
import { useAdmin } from "../../lib/context";
import { dateOf, daysLeft, rupees, setBilling, useBilling, useStartPlan } from "../../lib/billing";
import { Card, ErrorState, Notice, PageHeader, PageFallback } from "../common";

const INCLUDED = ["Your shop on yourname.looqstore.com", "Unlimited products", "1,000 AI assistant replies a month", "Orders on WhatsApp, Telegram or your own payment link", "Cancel any time from Settings"];

function Included() {
  return (
    <ul className="space-y-2.5">
      {INCLUDED.map((t) => <li key={t} className="flex items-start gap-2.5 text-body text-ink"><CheckCircle size={20} weight="fill" className="mt-0.5 shrink-0 text-success" aria-hidden="true" />{t}</li>)}
    </ul>
  );
}

/** Full-page step shown instead of the admin when the shop can't sell yet (no plan, or the plan ended). */
export function PlanGate() {
  const { user, tenant, isAdmin, signOut } = useAdmin();
  const { billing } = useBilling();
  const { start, busy, error } = useStartPlan({ storeName: tenant?.name, email: user?.email });
  const trial = billing?.trialAvailable;               // only if a free trial is switched on
  const first = billing?.state === "needs_card";      // never paid: opening the shop for the first time
  const price = rupees(billing?.priceMinor);
  const shopHost = typeof window !== "undefined" ? window.location.host.replace(/-admin\./, ".") : "your shop";
  // sign-in links land here with ?welcome=…&signin=…: tidy the address bar, they mean nothing to the owner
  useEffect(() => { if (window.location.search) window.history.replaceState(null, "", window.location.pathname); }, []);
  const steps = first
    ? [["Account created", "You're signed in as " + (user?.email || "the owner"), "done"], [trial ? "Add a card" : `Pay ${price}`, trial ? "Start the free trial" : "First month, by card or UPI", "now"], ["Your shop goes live", shopHost, "next"]]
    : [["Restart the plan", `${price} a month`, "now"], ["Your shop opens again", shopHost, "next"]];
  return (
    <div className="min-h-screen bg-tile">
      <div className="mx-auto grid min-h-screen max-w-[1040px] items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_480px] lg:gap-16">
        <section>
          <p className="text-[22px] font-extrabold tracking-[-0.04em] text-ink">looq<span className="text-accent">.</span> <span className="font-semibold text-ink-muted">store</span></p>
          <p className="mt-8 text-label font-semibold uppercase tracking-[0.14em] text-accent">{first ? "One last step" : "Your plan has ended"}</p>
          <h1 className="mt-2 text-[32px] font-extrabold leading-[1.1] tracking-[-0.035em] text-ink sm:text-[42px]">
            {trial ? `Start your ${billing?.trialDays}-day free trial` : first ? <>Pay {price} and <span className="text-accent">{tenant?.name || "your shop"}</span> goes live</> : "Restart your plan to reopen your shop"}
          </h1>
          <p className="mt-3 max-w-[460px] text-body text-ink-muted">
            {first
              ? <>Nobody can see your shop yet. It opens to customers at <span className="font-semibold text-ink">{shopHost}</span> the moment your payment is confirmed.</>
              : <>Customers can't see your shop right now. Your products and settings are all still here, and it opens again as soon as you pay.</>}
          </p>
          <ol className="mt-8 space-y-4">
            {steps.map(([title, sub, st], i) => (
              <li key={title} className="flex items-center gap-3.5">
                <span className={`grid size-9 shrink-0 place-items-center rounded-full text-[14px] font-bold ${st === "done" ? "bg-success text-white" : st === "now" ? "bg-ink text-bg" : "border border-border bg-surface text-ink-muted"}`}>
                  {st === "done" ? <CheckCircle size={20} weight="bold" aria-hidden="true" /> : i + 1}
                </span>
                <span><span className={`block text-body font-semibold ${st === "next" ? "text-ink-muted" : "text-ink"}`}>{title}</span><span className="block text-label text-ink-muted">{sub}</span></span>
              </li>
            ))}
          </ol>
        </section>
        <section className="rounded-[28px] border border-border bg-surface p-6 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.25)] sm:p-8">
          <p className="text-label font-semibold text-ink-muted">Hosted plan</p>
          <p className="mt-1 flex items-baseline gap-1.5"><span className="text-[44px] font-extrabold tracking-[-0.04em] text-ink">{price}</span><span className="text-body text-ink-muted">/ month + GST</span></p>
          <div className="my-6 h-px bg-border" />
          <Included />
          {error && <Notice tone="error" className="mt-5">{error}</Notice>}
          {isAdmin ? (
            <Button size="lg" className="mt-7 w-full" icon={CreditCard} loading={busy} onClick={start}>
              {trial ? "Add card and start free trial" : first ? `Pay ${price} and open my shop` : `Restart for ${price}/month`}
            </Button>
          ) : (
            <Notice className="mt-6" title="Only the shop owner can do this">Ask the owner of {tenant?.name || "this shop"} to sign in and pay.</Notice>
          )}
          <p className="mt-4 flex items-center justify-center gap-1.5 text-label text-ink-muted"><LockKey size={14} aria-hidden="true" /> Secure payment by Razorpay. We never see your card number.</p>
          <button type="button" onClick={signOut} className="mx-auto mt-5 flex items-center gap-1.5 text-label font-semibold text-ink-muted hover:text-ink"><SignOut size={16} aria-hidden="true" /> Sign out</button>
        </section>
      </div>
    </div>
  );
}

/** One line at the top of the admin while it matters: trial days left, or a charge that's failing. */
export function PlanBanner() {
  const { billing } = useBilling();
  if (!billing?.enabled) return null;
  const s = billing.state;
  let tone = "", text = "";
  if (s === "trial") { const d = daysLeft(billing.trialEndsAt); if (d > 3) return null; tone = "info"; text = `Free trial: ${d} day${d === 1 ? "" : "s"} left. Then ${rupees(billing.priceMinor)}/month.`; }
  else if (s === "past_due") { tone = "warning"; text = "Your last payment didn't go through. Razorpay will try again; update your card so your shop stays open."; }
  else if (s === "ending") { tone = "warning"; text = `Your plan is cancelled. Your shop stays open until ${dateOf(billing.accessUntil)}.`; }
  else return null;
  return (
    <div className={`border-b px-4 py-2.5 text-center text-label ${tone === "warning" ? "border-warning/30 bg-warning/10" : "border-border bg-tile"}`}>
      {text} <Link to="/settings/billing" className="font-semibold text-ink underline underline-offset-2">Plan & billing</Link>
    </div>
  );
}

const STATE_TEXT = {
  free: ["Free", "This shop doesn't need a plan."],
  needs_card: ["Not started", "Pay for the first month to open your shop."],
  trial: ["Free trial", ""],
  active: ["Active", ""],
  past_due: ["Payment failing", "Razorpay is retrying the charge."],
  ending: ["Cancelled", ""],
  inactive: ["Ended", "Your shop isn't taking orders."],
};

/** Settings → Plan & billing. */
export function PlanPage() {
  const { user, tenant, isAdmin } = useAdmin();
  const { billing, status, error, reload } = useBilling();
  const { start, busy, error: startError } = useStartPlan({ storeName: tenant?.name, email: user?.email });
  const [cancelling, setCancelling] = useState(false);
  if (!billing && status !== "error") return <PageFallback />;
  if (!billing) return <ErrorState error={error} onRetry={reload} />;

  const s = billing.state;
  const [label, sub] = STATE_TEXT[s] || ["", ""];
  const price = rupees(billing.priceMinor);
  let detail = sub;
  if (s === "trial") detail = `Free until ${dateOf(billing.trialEndsAt)}. Then ${price}/month on your saved card or UPI AutoPay.`;
  if (s === "active") detail = `${price}/month. ${billing.currentEnd ? `Renews on ${dateOf(billing.currentEnd)}.` : ""}`;
  if (s === "ending") detail = `Your shop stays open until ${dateOf(billing.accessUntil)}. You won't be charged again.`;

  const cancel = async () => {
    if (!window.confirm(s === "trial" ? "Cancel your free trial? Your shop will stop taking orders." : "Cancel your plan? Your shop stays open until the end of the period you've paid for.")) return;
    setCancelling(true);
    try { setBilling(await api.billingCancel()); toast.success("Plan cancelled"); }
    catch (e) { toast.error(e?.message || "Couldn't cancel. Please try again."); }
    finally { setCancelling(false); }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Plan & billing" description="Your looq store Hosted plan. Payments are handled by Razorpay." />
      <div className="space-y-5">
        <Card title="Hosted plan" description={billing.enabled ? `${price} a month${billing.trialDays ? `, ${billing.trialDays}-day free trial` : ""}. Cancel any time.` : "Self-hosted: no plan needed"}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="flex items-center gap-2 text-title text-ink"><ShieldCheck size={22} className={billing.canSell ? "text-success" : "text-danger"} aria-hidden="true" /> {label}</p>
              {detail && <p className="mt-1 text-body text-ink-muted">{detail}</p>}
            </div>
            {billing.enabled && isAdmin && (
              <div className="flex shrink-0 flex-wrap gap-2">
                {["needs_card", "inactive"].includes(s) && <Button icon={ArrowRight} loading={busy} onClick={start}>{billing.trialAvailable ? "Start free trial" : s === "needs_card" ? `Pay ${price} and open my shop` : `Restart for ${price}/month`}</Button>}
                {["trial", "active", "past_due"].includes(s) && <Button variant="secondary" loading={cancelling} onClick={cancel}>Cancel plan</Button>}
              </div>
            )}
          </div>
          {startError && <Notice tone="error" className="mt-4">{startError}</Notice>}
          {s === "past_due" && <Notice tone="warning" className="mt-4" title="Update your payment method">Open the Razorpay email about this subscription and update your card or UPI there. Razorpay retries automatically.</Notice>}
        </Card>
        <Card title="What's included"><Included /></Card>
      </div>
    </div>
  );
}
