// The Hosted plan, three ways: a full-page "pay to open your shop" step before the shop can sell (PlanGate), a slim banner in the
// shell when a charge is failing or the plan is ending (PlanBanner), and the "Plan & billing" settings page (PlanPage).
// There is no free trial: the plan is paid upfront (monthly).
// Paying is ONE-TIME: the button opens the server's pay-again page (card first, then UPI / QR) and the shop reopens the moment it is paid.
// Automatic renewal (a card or UPI AutoPay mandate) is a separate, optional step, never required. The server hands out both links.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowsClockwise, CheckCircle, CreditCard, LockKey, ShieldCheck, SignOut } from "@phosphor-icons/react";
import { Button, toast } from "@looq-store/shared/ui";
import { api } from "../../lib/api";
import { useAdmin } from "../../lib/context";
import { dateOf, daysLeft, goTo, longDateOf, paidThrough, rupees, setBilling, useBilling, useRefreshOnReturn } from "../../lib/billing";
import { Card, ErrorState, Notice, PageHeader, PageFallback } from "../common";

const INCLUDED = ["Your shop on yourname.looqstore.com", "Unlimited products", "1,000 AI assistant replies a month", "Orders on WhatsApp, Telegram or your own payment link", "No lock-in: pay month by month, stop any time"];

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
  useRefreshOnReturn();
  const [going, setGoing] = useState(false);
  const payUrl = billing?.payUrl || null;               // one-time pay-again page; null only while a live automatic renewal is being retried
  const first = billing?.state === "needs_card";      // never paid: opening the shop for the first time
  const price = rupees(billing?.priceMinor);
  const shopHost = typeof window !== "undefined" ? window.location.host.replace(/-admin\./, ".") : "your shop";
  // sign-in links land here with ?welcome=…&signin=…: tidy the address bar, they mean nothing to the owner
  useEffect(() => { if (window.location.search) window.history.replaceState(null, "", window.location.pathname); }, []);
  const steps = first
    ? [["Account created", "You're signed in as " + (user?.email || "the owner"), "done"], [`Pay ${price}`, "First month, by card, UPI or QR", "now"], ["Your shop goes live", shopHost, "next"]]
    : [[`Pay ${price} once`, "Card, UPI or QR. One month, nothing recurring", "now"], ["Your shop opens again", shopHost, "next"]];
  return (
    <div className="min-h-screen bg-tile">
      <div className="mx-auto grid min-h-screen max-w-[1040px] items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_480px] lg:gap-16">
        <section>
          <p className="text-[22px] font-extrabold tracking-[-0.04em] text-ink">looq<span className="text-accent-strong">.</span> <span className="font-semibold text-ink-muted">store</span></p>
          <p className="mt-8 text-label font-semibold uppercase tracking-[0.14em] text-accent-strong">{first ? "One last step" : "Your month has ended"}</p>
          <h1 className="mt-2 text-[32px] font-extrabold leading-[1.1] tracking-[-0.035em] text-ink sm:text-[42px]">
            {first ? <>Pay {price} and <span className="text-accent-strong">{tenant?.name || "your shop"}</span> goes live</> : "Pay once to reopen your shop"}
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
          {isAdmin ? (
            payUrl ? (
              <>
                <Button size="lg" className="mt-7 w-full" icon={CreditCard} loading={going} onClick={() => { setGoing(true); goTo(payUrl); }}>
                  {first ? `Pay ${price} and open my shop` : `Pay ${price} and reopen my shop`}
                </Button>
                <p className="mt-3 text-center text-label text-ink-muted">Pay by card, UPI or QR. It's a single payment for one month. Automatic renewal is optional and can be set up later in Plan &amp; billing.</p>
              </>
            ) : (
              <Notice className="mt-6" tone="warning" title="Your automatic renewal is still being retried">Razorpay is trying your saved card or UPI again. Check the e-mail from Razorpay to update it, or contact support@looqstore.com and we'll help.</Notice>
            )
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

/** One line at the top of the admin while it matters: a payment that's due or failing, or a plan that's ending. */
export function PlanBanner() {
  const { billing } = useBilling();
  if (!billing?.enabled) return null;
  const s = billing.state, manual = billing.renewalMode === "manual";
  let tone = "", text = "";
  if (s === "past_due" && manual) { tone = "warning"; text = `Your paid month has ended. Your shop stays open until ${longDateOf(billing.accessUntil)}. Pay once to keep it open.`; }
  else if (s === "past_due") { tone = "warning"; text = "Your last payment didn't go through. Razorpay will try again; update your card so your shop stays open."; }
  else if (s === "active" && manual && billing.paidUntil && daysLeft(billing.paidUntil) <= 3) { tone = "warning"; text = `Your shop is paid until ${longDateOf(billing.paidUntil)}. Pay again to keep it open.`; }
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
  active: ["Active", ""],
  past_due: ["Payment due", ""],
  ending: ["Cancelled", ""],
  inactive: ["Paused", "Your shop isn't taking orders until you pay."],
};

/** Settings → Plan & billing. */
export function PlanPage() {
  const { isAdmin } = useAdmin();
  const { billing, status, error, reload } = useBilling();
  useRefreshOnReturn();
  const [cancelling, setCancelling] = useState(false);
  const [going, setGoing] = useState("");
  if (!billing && status !== "error") return <PageFallback />;
  if (!billing) return <ErrorState error={error} onRetry={reload} />;

  const s = billing.state;
  // self-hosted (or a free shop) has no plan: say that once, and skip everything about paying
  if (!billing.enabled || s === "free") {
    return (
      <div className="max-w-3xl">
        <PageHeader title="Plan & billing" description="Your looq store plan." />
        <Card title="No plan needed"><p className="text-body text-ink-muted">This shop doesn't need a plan. Nothing to pay and nothing to set up.</p></Card>
      </div>
    );
  }
  const auto = billing.renewalMode === "auto";
  const through = paidThrough(billing);
  const price = rupees(billing.priceMinor);
  const [label, sub] = STATE_TEXT[s] || ["", ""];
  // plain words, one fact per sentence: until when it's paid, and who presses the button each month
  let detail = sub;
  if (s === "active" || s === "trial") detail = through ? `Your shop is paid until ${longDateOf(through)}. ${auto ? "Renews automatically each month." : "You pay by hand each month."}` : `${price} a month. ${auto ? "Renews automatically." : "You pay by hand each month."}`;
  else if (s === "past_due" && !auto) detail = `Your paid month ended${through ? ` on ${longDateOf(through)}` : ""}. Your shop stays open until ${longDateOf(billing.accessUntil)}. Pay once to keep it open.`;
  else if (s === "past_due") detail = "Razorpay is retrying the charge. Your shop stays open meanwhile.";
  else if (s === "ending") detail = `Your shop stays open until ${longDateOf(billing.accessUntil)}. You won't be charged again.`;
  else if (s === "inactive" && through) detail = `Your paid month ended on ${longDateOf(through)}. Your products and settings are safe; your shop reopens the moment you pay.`;

  const payUrl = isAdmin ? billing.payUrl : null, autoUrl = isAdmin ? billing.autoRenewUrl : null;
  const due = ["needs_card", "inactive", "past_due"].includes(s);       // the owner needs to pay now (primary action)
  const payLabel = s === "needs_card" ? `Pay ${price} and open my shop` : s === "inactive" ? `Pay ${price} and reopen my shop` : due ? `Pay ${price} now` : `Pay ${price} for next month`;
  const go = (key, url) => { setGoing(key); goTo(url); };

  const cancel = async () => {
    if (!window.confirm("Stop automatic renewal? Your shop stays open until the end of the period you've paid for.")) return;
    setCancelling(true);
    try { setBilling(await api.billingCancel()); toast.success("Automatic renewal stopped"); }
    catch (e) { toast.error(e?.message || "Couldn't cancel. Please try again."); }
    finally { setCancelling(false); }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Plan & billing" description="Your looq store Hosted plan. Payments are handled by Razorpay." />
      <div className="space-y-5">
        <Card title="Hosted plan" description={`${price} a month + GST, paid upfront.`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="flex items-center gap-2 text-title text-ink"><ShieldCheck size={22} className={billing.canSell ? "text-success" : "text-danger"} aria-hidden="true" /> {label}</p>
              {detail && <p className="mt-1 text-body text-ink-muted">{detail}</p>}
              <p className="mt-2 inline-flex items-center gap-1.5 text-label font-semibold text-ink"><ArrowsClockwise size={16} className="text-ink-muted" aria-hidden="true" />{auto ? "Renews automatically" : "You pay each month by hand"}</p>
            </div>
            {payUrl && (
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button icon={CreditCard} variant={due ? "primary" : "secondary"} loading={going === "pay"} onClick={() => go("pay", payUrl)}>{payLabel}</Button>
              </div>
            )}
          </div>
          {payUrl && <p className="mt-3 text-label text-ink-muted">Pay by card, UPI or QR. One payment adds one month, and your shop reopens straight away if it was paused.</p>}
          {isAdmin && !payUrl && s === "past_due" && auto && <Notice tone="warning" className="mt-4" title="Update your payment method">Open the Razorpay email about this subscription and update your card or UPI there. Razorpay retries automatically.</Notice>}
          {isAdmin && !auto && s !== "needs_card" && <p className="mt-3 text-label text-ink-muted">Nothing recurring to cancel. If a month isn't paid, your shop pauses 3 days after it ends and reopens the moment you pay.</p>}
        </Card>
        {autoUrl && (
          <Card title="Renew automatically (optional)" description="Skip the monthly reminder.">
            <p className="text-body text-ink-muted">Save a card or set up UPI AutoPay and we'll renew your plan each month. You're not charged until the month you've paid for ends, and you can stop it any time. Paying by hand works just as well.</p>
            <Button className="mt-4" variant="secondary" icon={ArrowsClockwise} loading={going === "auto"} onClick={() => go("auto", autoUrl)}>Set up automatic renewal</Button>
          </Card>
        )}
        {isAdmin && auto && ["active", "past_due", "trial"].includes(s) && (
          <Card title="Automatic renewal" description="Charged by Razorpay each month.">
            <p className="text-body text-ink-muted">Stopping it keeps your shop open until the end of the month you've paid for. After that you can pay by hand, month by month.</p>
            <Button className="mt-4" variant="secondary" loading={cancelling} onClick={cancel}>Stop automatic renewal</Button>
          </Card>
        )}
        <Card title="What's included"><Included /></Card>
      </div>
    </div>
  );
}
