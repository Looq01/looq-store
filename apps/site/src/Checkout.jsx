// looqstore.com/checkout#<token>: pay for the first month BEFORE any shop or subdomain exists.
// The server picks the provider from the buyer's country and says what it charges (info.provider, info.charge.text):
//   razorpay  the first month is a ONE-TIME payment (a Razorpay Order) in a window on this page: card first, UPI and QR below it.
//             Nothing recurring is set up here, because UPI AutoPay mandates failed for most buyers. After paying, the owner is
//             invited to set up automatic renewal (optional).
//   dodo      a redirect to Dodo Payments' own page, which starts a monthly subscription in US dollars.
// The shop is created on the server only once the provider confirms the payment (or its webhook does, if this tab closes).
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowsClockwise, CheckCircle, CreditCard, LockKey, SpinnerGap, WarningCircle } from "@phosphor-icons/react";
import { API_URL, SUPPORT_EMAIL } from "./lib";
import { Wordmark } from "./ui";
import { money } from "./pricing";

const KEY = "looq.checkout";
const unwrap = (j) => (j && typeof j === "object" && "data" in j && j.data && typeof j.data === "object" ? j.data : j);
// An API older than regional prices sends no provider, and takes every payment through Razorpay.
const providerOf = (i) => (i?.provider === "dodo" ? "dodo" : "razorpay");
// The amount this buyer is charged, as the server words it. Empty when unknown: a guessed figure is never shown.
const priceOf = (i) => i?.charge?.text || (i?.priceMinor ? money(i.currency === "USD" ? "$" : "₹", i.priceMinor / 100) : "");
const NETWORK = "Couldn't reach looq store. Check your connection and try again.";
const TEMPORARY = "We couldn't load your checkout just now. Nothing has been charged. Please try again in a moment.";
// the server's text for these names settings only the owner of the platform can change: say something a buyer can act on
const DODO_UNAVAILABLE = `Payment isn't available for your country just now. Nothing has been charged. Please try again later, or write to ${SUPPORT_EMAIL}.`;
const SWITCHED = {
  use_dodo: "Payment from your country is taken in US dollars by Dodo Payments. Check the price shown now, then press Pay again.",
  use_razorpay: "Payment from India is taken in rupees by Razorpay. Check the price shown now, then press Pay again.",
};
let memToken = ""; // kept in memory too: storage can be blocked, and the hash is stripped after the first read (StrictMode runs effects twice)
let razorpayLoad = null;

async function post(path, body) {
  let res;
  try { res = await fetch(`${API_URL}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "omit" }); }
  catch { throw Object.assign(new Error(NETWORK), { code: "network" }); }
  const j = unwrap(await res.json().catch(() => null));
  if (!res.ok) throw Object.assign(new Error(j?.error?.message || NETWORK), { code: j?.error?.code, status: res.status });
  return j;
}

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(true);
  if (!razorpayLoad) {
    razorpayLoad = new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.onload = () => resolve(true);
      s.onerror = () => { s.remove(); razorpayLoad = null; resolve(false); };
      document.head.appendChild(s);
    });
  }
  return razorpayLoad;
}

function dropToken() {
  memToken = "";
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
}

/** The token arrives in the #fragment (never sent to any server in a URL); keep it for this tab so a refresh still works. */
function readToken() {
  if (typeof window === "undefined") return "";
  const fromHash = window.location.hash.replace(/^#/, "");
  if (/^[A-Za-z0-9_-]{20,200}$/.test(fromHash)) {
    memToken = fromHash;
    try { sessionStorage.setItem(KEY, fromHash); } catch { /* private mode */ }
    window.history.replaceState(null, "", window.location.pathname);
    return fromHash;
  }
  try { return memToken || sessionStorage.getItem(KEY) || ""; } catch { return memToken; }
}

function Brand() {
  return <Wordmark />;
}

function Steps({ email, address, paid, dodo }) {
  const steps = [
    ["Account confirmed", email ? `Signed up as ${email}` : "Your e-mail is confirmed", "done"],
    [paid ? "Payment received" : "Pay for your first month", paid ? "Thank you" : dodo ? "Then monthly, until you cancel" : "Card, UPI or QR, one time", paid ? "done" : "now"],
    ["Your shop goes live", address, paid ? "now" : "next"],
  ];
  return (
    <ol className="mt-8 space-y-4">
      {steps.map(([title, sub, st], i) => (
        <li key={title} className="flex items-center gap-3.5">
          <span className={`grid size-9 shrink-0 place-items-center rounded-full text-[14px] font-bold ${st === "done" ? "bg-success text-white" : st === "now" ? "bg-ink text-white" : "border border-border bg-white text-ink-muted"}`}>
            {st === "done" ? <CheckCircle size={20} weight="bold" aria-hidden="true" /> : i + 1}
          </span>
          <span className="min-w-0"><span className={`block text-[15px] font-semibold ${st === "next" ? "text-ink-muted" : "text-ink"}`}>{title}</span><span className="block break-all text-[13px] text-ink-muted">{sub}</span></span>
        </li>
      ))}
    </ol>
  );
}

// Card first (the global default), UPI and QR right below it for Indian buyers. Razorpay keeps its other methods under these blocks.
const PAY_DISPLAY = {
  blocks: { cards: { name: "Pay by card", instruments: [{ method: "card" }] }, upi: { name: "UPI / QR", instruments: [{ method: "upi" }] } },
  sequence: ["block.cards", "block.upi"],
  preferences: { show_default_blocks: true },
};

const INCLUDED = ["Your shop on your own looqstore.com address", "Unlimited products from a Sheet, Excel, CSV or by hand", "1,000 AI assistant replies a month", "Orders on WhatsApp, Telegram or your payment link"];

export default function Checkout() {
  const [token, setToken] = useState("");
  const [info, setInfo] = useState(null);
  const [phase, setPhase] = useState("loading"); // loading | pay | paying | processing | ready | retry | error
  const [error, setError] = useState("");
  const [fatal, setFatal] = useState("");
  const [stalled, setStalled] = useState(false);
  const poll = useRef(0);
  const alive = useRef(true);

  // the webhook may still be creating the shop: check again every few seconds
  const waitForShop = useCallback((t, tries = 0) => {
    setPhase("processing"); setStalled(false); setError("");
    clearTimeout(poll.current);
    poll.current = setTimeout(async () => {
      const i = await post("/api/platform/checkout/info", { token: t }).catch(() => null);
      if (!alive.current) return;
      if (i?.state === "ready") { dropToken(); setInfo(i); setPhase("ready"); }
      else if (tries < 40) waitForShop(t, tries + 1);
      else { setError("Your payment is safe. Opening the shop is taking longer than usual."); setStalled(true); }
    }, 3000);
  }, []);

  const load = useCallback(async (t) => {
    setPhase("loading"); setError("");
    try {
      const i = await post("/api/platform/checkout/info", { token: t });
      if (!alive.current) return null;
      setInfo(i);
      if (i.state === "ready") { dropToken(); setPhase("ready"); }
      else if (i.state === "processing") waitForShop(t);
      else {
        setPhase("pay");
        if (providerOf(i) === "dodo" && i.dodo?.lastError) setError(i.dodo.lastError);
      }
      return i;
    } catch (e) {
      if (!alive.current) return null;
      if (e.status === 404 || String(e.code || "").startsWith("checkout_")) {
        if (e.code === "checkout_not_found" || e.code === "checkout_expired") dropToken();
        setFatal(e.message); setPhase("error"); return null;
      }
      // network error, 429, 5xx, billing not configured: nothing is wrong with the link, so let them retry
      setError(e.code === "network" ? e.message : TEMPORARY); setPhase("retry"); return null;
    }
  }, [waitForShop]);

  useEffect(() => {
    alive.current = true;
    const t = readToken();
    setToken(t);
    if (!t) { setFatal("This checkout link isn't valid. Please sign up again."); setPhase("error"); return; }
    load(t);
    // Back from Dodo's page can restore this one as it was left, with the button still spinning: ask the server again
    const back = (e) => { if (e.persisted) load(t); };
    window.addEventListener("pageshow", back);
    return () => { alive.current = false; clearTimeout(poll.current); window.removeEventListener("pageshow", back); };
  }, [load]);

  const pay = async () => {
    setError(""); setPhase("paying");
    try {
      if (providerOf(info) === "dodo") {
        const s = await post("/api/platform/checkout/dodo", { token });
        if (!String(s?.url || "").startsWith("https://")) throw new Error(DODO_UNAVAILABLE);
        window.location.assign(s.url);
        return;
      }
      if (!(await loadRazorpay()) || !window.Razorpay) throw new Error("Couldn't load the payment window. Check your connection and try again.");
      const start = await post("/api/platform/checkout/start", { token });
      const rp = new window.Razorpay({
        key: start.keyId,
        order_id: start.orderId,
        name: "looq store",
        description: `Hosted plan · first month ${priceOf(start)}`,
        prefill: { name: start.name || "", email: start.email || "" },
        notes: { shop: info?.address || "" },
        theme: { color: "#111111" },
        config: { display: PAY_DISPLAY },
        handler: async (r) => {
          setPhase("processing");
          try {
            const v = await post("/api/platform/checkout/verify", { token, razorpay_payment_id: r.razorpay_payment_id, razorpay_order_id: r.razorpay_order_id, razorpay_signature: r.razorpay_signature });
            if (v.state === "ready" && v.redirect) { dropToken(); window.location.assign(v.redirect); return; }
            waitForShop(token);
          } catch (e) {
            if (e.code === "invalid_signature" || e.code === "payment_not_completed") { setError(e.message); setPhase("pay"); return; }
            // payment went through on Razorpay but we couldn't hear back: the webhook finishes it
            waitForShop(token);
          }
        },
        modal: { ondismiss: () => setPhase((p) => (p === "paying" ? "pay" : p)) },
      });
      rp.on("payment.failed", (r) => { setError(r?.error?.description || "The payment didn't go through. You weren't charged; please try again."); setPhase("pay"); });
      rp.open();
    } catch (e) {
      if (e.code === "already_paid" || e.code === "payment_pending") { waitForShop(token); return; }
      if (SWITCHED[e.code]) {
        // the country changed since the page loaded: fetch the price and provider again, and let the buyer see them first
        const i = await load(token);
        if (i?.state === "pay") setError(SWITCHED[e.code]);
        return;
      }
      setError(String(e.code || "").startsWith("dodo_") ? DODO_UNAVAILABLE : e.message || NETWORK); setPhase("pay");
    }
  };

  const price = priceOf(info);
  const dodo = providerOf(info) === "dodo";
  const payLabel = price ? `Pay ${price} and open my shop` : "Pay and open my shop";
  const included = [...INCLUDED, dodo ? "Cancel any time from your shop admin" : "No auto-debit: you choose how to renew"];
  return (
    <main className="min-h-dvh bg-tile font-inter text-ink">
      <div className="mx-auto grid min-h-dvh max-w-[1040px] items-center gap-8 px-5 py-10 lg:grid-cols-[1fr_460px] lg:gap-16">
        {phase === "retry" ? (
          <section className="mx-auto max-w-md text-center lg:col-span-2">
            <Brand />
            <span className="mx-auto mt-8 grid size-14 place-items-center rounded-full bg-accent/10 text-accent-strong"><WarningCircle size={30} weight="fill" aria-hidden="true" /></span>
            <h1 className="mt-4 text-[30px] font-extrabold leading-tight tracking-[-0.03em]">Temporary problem</h1>
            <p role="alert" className="mt-3 text-[16px] text-ink-muted">{error}</p>
            <button type="button" onClick={() => load(token)} className="mt-7 inline-flex h-12 items-center gap-2 rounded-pill bg-ink px-6 text-[15px] font-semibold text-white hover:bg-ink/85">Try again <ArrowRight size={16} aria-hidden="true" /></button>
          </section>
        ) : phase === "error" ? (
          <section className="mx-auto max-w-md text-center lg:col-span-2">
            <Brand />
            <span className="mx-auto mt-8 grid size-14 place-items-center rounded-full bg-accent/10 text-accent-strong"><WarningCircle size={30} weight="fill" aria-hidden="true" /></span>
            <h1 className="mt-4 text-[30px] font-extrabold leading-tight tracking-[-0.03em]">This link doesn't work</h1>
            <p className="mt-3 text-[16px] text-ink-muted">{fatal}</p>
            <a href="/signup" className="mt-7 inline-flex h-12 items-center gap-2 rounded-pill bg-ink px-6 text-[15px] font-semibold text-white hover:bg-ink/85">Sign up again <ArrowRight size={16} /></a>
          </section>
        ) : (
          <>
            <section>
              <Brand />
              <p className="mt-8 text-[13px] font-semibold uppercase tracking-[0.14em] text-accent-strong">{phase === "ready" ? "All done" : "One last step"}</p>
              <h1 className="mt-2 text-[34px] font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-[44px]">
                {phase === "ready" ? <>Your shop is <span className="text-accent-strong">live</span></> : <>Pay {price ? `${price} ` : ""}and <span className="text-accent-strong">{info?.storeName || "your shop"}</span> goes live</>}
              </h1>
              <p className="mt-3 max-w-[470px] text-[16px] leading-7 text-ink-muted">
                {phase === "ready"
                  ? <>Customers can now visit <span className="font-semibold text-ink">{info?.address}</span>. Sign in to your admin to add your products.</>
                  : <>We create your shop at <span className="font-semibold text-ink">{info?.address || "your address"}</span> the moment your payment is confirmed. Until then the address is held for you.</>}
              </p>
              <Steps email={info?.email} address={info?.address || ""} paid={phase === "ready" || phase === "processing"} dodo={dodo} />
            </section>

            <section className="rounded-[28px] border border-border bg-white p-6 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.25)] sm:p-8">
              {phase === "loading" ? (
                <div className="grid h-[380px] place-items-center text-ink-muted" role="status" aria-label="Loading"><SpinnerGap size={30} className="animate-spin" /></div>
              ) : phase === "ready" ? (
                <div className="py-6 text-center" role="status" aria-live="polite">
                  <span className="mx-auto grid size-14 place-items-center rounded-full bg-success/10 text-success"><CheckCircle size={32} weight="fill" aria-hidden="true" /></span>
                  <p className="mt-4 text-[22px] font-extrabold tracking-[-0.02em]">Payment received</p>
                  <p className="mt-2 text-[15px] text-ink-muted">Your receipt is on its way to {info?.email}.</p>
                  {info?.adminUrl && <a href={info.adminUrl} className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-accent px-6 text-[15px] font-semibold text-accent-ink hover:bg-accent/90">Go to my shop admin <ArrowRight size={16} /></a>}
                  {info?.autoRenewUrl && (
                    <div className="mt-6 rounded-tile border border-border bg-tile p-4 text-left">
                      <p className="flex items-center gap-2 text-[15px] font-bold"><ArrowsClockwise size={18} aria-hidden="true" /> Renew automatically? <span className="font-medium text-ink-muted">(optional)</span></p>
                      <p className="mt-1.5 text-[14px] leading-6 text-ink-muted">Save a card or set up UPI AutoPay and we renew each month for you. Nothing is charged now: the first automatic charge happens when this month ends. Skip it and we'll email you a one-click link to pay before then.</p>
                      <a href={info.autoRenewUrl} className="mt-3 inline-flex h-11 items-center justify-center gap-2 rounded-pill border border-ink bg-white px-5 text-[14px] font-semibold text-ink hover:bg-tile">Set up automatic renewal</a>
                    </div>
                  )}
                </div>
              ) : phase === "processing" ? (
                <div className="py-10 text-center" role="status" aria-live="polite">
                  {!stalled && <SpinnerGap size={34} className="mx-auto animate-spin text-ink" aria-hidden="true" />}
                  <p className="mt-5 text-[20px] font-extrabold tracking-[-0.02em]">Opening your shop…</p>
                  <p className="mt-2 text-[15px] text-ink-muted">{error || "Payment received. This takes a few seconds; please keep this page open."}</p>
                  {stalled && <button type="button" onClick={() => waitForShop(token)} className="mt-6 inline-flex h-12 items-center justify-center rounded-pill bg-ink px-6 text-[15px] font-semibold text-white hover:bg-ink/85">Check again</button>}
                </div>
              ) : (
                <>
                  <p className="text-[14px] font-semibold text-ink-muted">Hosted plan · {dodo ? "monthly" : "first month"}</p>
                  <p className="mt-1 flex items-baseline gap-1.5"><span className="text-[44px] font-extrabold tracking-[-0.04em]">{price}</span><span className="text-[15px] text-ink-muted">{dodo ? "a month" : "one time"}, no tax added</span></p>
                  <p className="mt-1 text-[13px] font-semibold text-ink-muted">{dodo ? "Charged in US dollars (USD) each month until you cancel" : "Pay by card, UPI or QR · no auto-debit, no mandate"}</p>
                  <div className="my-6 h-px bg-border" />
                  <ul className="space-y-2.5">
                    {included.map((t) => <li key={t} className="flex items-start gap-2.5 text-[15px]"><CheckCircle size={20} weight="fill" className="mt-0.5 shrink-0 text-success" aria-hidden="true" />{t}</li>)}
                  </ul>
                  {error && <p role="alert" className="mt-5 rounded-tile border border-accent/30 bg-accent/5 px-4 py-3 text-[14px] text-ink">{error}</p>}
                  <button type="button" onClick={pay} disabled={phase === "paying" || !token} className="mt-7 inline-flex h-14 w-full items-center justify-center gap-2 rounded-pill bg-accent px-6 py-3.5 text-[15px] font-semibold text-accent-ink transition hover:bg-accent/90 disabled:opacity-60">
                    {phase === "paying" ? <SpinnerGap size={18} className="animate-spin" aria-hidden="true" /> : <CreditCard size={18} aria-hidden="true" />}
                    {payLabel}
                  </button>
                  <p className="mt-3 text-center text-[13px] text-ink-muted">{dodo ? "You pay on Dodo Payments' own secure page." : "Card is shown first; UPI and QR are right below it."}</p>
                  <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[13px] text-ink-muted"><LockKey size={14} aria-hidden="true" /> Secure payment by {dodo ? "Dodo Payments" : "Razorpay"}. We never see your card number.</p>
                  <a href="/" className="mx-auto mt-4 flex w-fit items-center gap-1.5 text-[13px] font-semibold text-ink-muted hover:text-ink"><ArrowLeft size={14} aria-hidden="true" /> Not now</a>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
