// The Hosted plan, three ways: a full-page "start your trial" step before the shop can sell (PlanGate), a slim banner in the
// shell while on trial / when a charge is failing (PlanBanner), and the "Plan & billing" settings page (PlanPage).
import { useState } from "react";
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
  return (
    <div className="min-h-screen bg-bg px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-[520px]">
        <p className="text-[20px] font-extrabold tracking-[-0.04em] text-ink">looq<span className="text-accent">.</span> <span className="font-semibold text-ink-muted">store</span></p>
        <div className="mt-6 rounded-[24px] border border-border bg-surface p-6 shadow-sm sm:p-8">
          <p className="text-label font-semibold uppercase tracking-[0.14em] text-accent">{first ? "One last step" : "Your plan has ended"}</p>
          <h1 className="mt-1 text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-[32px]">
            {trial ? `Start your ${billing?.trialDays}-day free trial` : first ? "Open your shop" : "Restart your plan to reopen your shop"}
          </h1>
          <p className="mt-2 text-body text-ink-muted">
            {trial
              ? <>Add a card or UPI AutoPay to open <span className="font-semibold text-ink">{tenant?.name || "your shop"}</span>. You won't be charged today. After {billing?.trialDays} days it's {price}/month, and you can cancel before then from Settings.</>
              : first
                ? <><span className="font-semibold text-ink">{tenant?.name || "Your shop"}</span> is ready. Pay {price} for the first month to open it. After that it renews monthly by card or UPI AutoPay, and you can cancel any time from Settings.</>
                : <>Your shop isn't taking orders right now. Restart the plan for {price}/month and it opens again straight away. Your products and settings are all still here.</>}
          </p>
          <div className="mt-6"><Included /></div>
          {error && <Notice tone="error" className="mt-5">{error}</Notice>}
          {isAdmin ? (
            <Button size="lg" className="mt-6 w-full" icon={CreditCard} loading={busy} onClick={start}>
              {trial ? "Add card and start free trial" : first ? `Pay ${price} and open my shop` : `Restart for ${price}/month`}
            </Button>
          ) : (
            <Notice className="mt-6" title="Only the shop owner can do this">Ask the owner of {tenant?.name || "this shop"} to sign in and start the plan.</Notice>
          )}
          <p className="mt-4 flex items-center justify-center gap-1.5 text-label text-ink-muted"><LockKey size={14} aria-hidden="true" /> Payments by Razorpay. We never see your card number.</p>
        </div>
        <button type="button" onClick={signOut} className="mx-auto mt-6 flex items-center gap-1.5 text-label font-semibold text-ink-muted hover:text-ink"><SignOut size={16} aria-hidden="true" /> Sign out</button>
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
