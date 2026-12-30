import { useState } from "react";
import { ArrowSquareOut, CheckCircle, CreditCard, DeviceMobile, Link as LinkIcon, Wallet, WarningCircle } from "@phosphor-icons/react";
import { formatMoney } from "@looq-store/shared";
import { Button, Input } from "@looq-store/shared/ui";
import { CopyButton, Notice, Pill } from "../common";
import { isHttpsUrl } from "../../lib/util";
import { isUpiId } from "../../lib/orderModes";
import { qrMatrix } from "../../lib/qr";
import { checkKeys } from "./keyCheck";

const CHOICES = [
  { value: "razorpay", label: "Razorpay", text: "UPI, cards, netbanking", icon: CreditCard },
  { value: "stripe", label: "Stripe", text: "Cards, worldwide", icon: Wallet },
  { value: "upi", label: "UPI (direct)", text: "Rupees only, you check each payment", icon: DeviceMobile },
  { value: "link", label: "Payment link", text: "Any payment page, you check each payment", icon: LinkIcon },
];

/** Webhook events the server acts on (looq-store-server src/commerce/ownPayment.ts). */
const EVENTS = {
  razorpay: ["payment.captured", "order.paid", "payment.failed"],
  stripe: ["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed"],
};

const Ext = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-ink underline underline-offset-2">
    {children} <ArrowSquareOut size={14} aria-hidden="true" />
  </a>
);
const B = ({ children }) => <strong className="font-semibold text-ink">{children}</strong>;

function Step({ n, title, children }) {
  return (
    // on a phone the instructions use the full width under the heading; wider screens indent them past the number
    <li className="grid grid-cols-[28px_minmax(0,1fr)] content-start gap-x-3 gap-y-3 sm:gap-x-4">
      <span className="mt-0.5 grid h-7 w-7 place-items-center rounded-full bg-ink text-label font-semibold text-bg" aria-hidden="true">{n}</span>
      <h3 className="self-center text-body font-semibold text-ink">{title}</h3>
      <div className="col-span-2 flex min-w-0 flex-col gap-3 sm:col-span-1 sm:col-start-2">{children}</div>
    </li>
  );
}
const Lines = ({ children }) => <ul className="flex list-disc flex-col gap-1.5 pl-4 text-body text-ink-muted marker:text-border">{children}</ul>;

function ProviderPicker({ value, onChange, upiBlocked, error }) {
  return (
    <fieldset>
      <legend className="mb-2 text-label font-semibold text-ink">Where do you want to be paid?</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {CHOICES.map((c) => {
          const off = c.value === "upi" && upiBlocked && value !== "upi";
          return (
            <label key={c.value} className={`flex min-h-[64px] items-center gap-3 rounded-card border p-3 ${value === c.value ? "border-ink bg-tile" : "border-border"} ${off ? "cursor-not-allowed opacity-55" : "cursor-pointer hover:border-ink"} has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink`}>
              <input type="radio" name="payment-provider" value={c.value} checked={value === c.value} disabled={off} onChange={() => onChange(c.value)} className="sr-only" />
              <c.icon size={22} className="shrink-0 text-ink" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-ink">{c.label}</span>
                <span className="block text-caption text-ink-muted">{c.text}</span>
              </span>
              {value === c.value && <CheckCircle size={20} weight="fill" className="shrink-0 text-ink" aria-hidden="true" />}
            </label>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-2 text-label text-danger">{error}</p>}
    </fieldset>
  );
}

const MONEY = {
  razorpay: ["The money goes to your own Razorpay account", "Your buyer pays through your keys. The payment lands in your Razorpay account and Razorpay sends it to your bank. looq store never receives it, never holds it and takes no cut. Razorpay charges you its own fee."],
  stripe: ["The money goes to your own Stripe account", "Your buyer pays through your keys. The payment lands in your Stripe balance and Stripe sends it to your bank. looq store never receives it, never holds it and takes no cut. Stripe charges you its own fee."],
  upi: ["The money goes straight to your bank account", "Your buyer pays your UPI ID from their own UPI app. looq store never sees it, so check your bank app before you mark an order Paid."],
  link: ["The money goes wherever your link sends it", "That is your own payment account. looq store only opens the link and can't see the payment, so check your account before you mark an order Paid."],
};

function WebhookUrl({ url, loading }) {
  if (url) {
    return (
      <div className="rounded-tile border border-border bg-tile p-3">
        <p className="text-caption font-medium text-ink-muted">Your webhook URL</p>
        <p className="mt-1 select-all break-all font-mono text-[13px] leading-5 text-ink">{url}</p>
        <CopyButton text={url} label="Copy URL" className="mt-2 !h-11" />
      </div>
    );
  }
  if (loading) return <p className="text-body text-ink-muted" role="status">Getting your webhook URL…</p>;
  return (
    <Notice tone="warning" title="We can't show your webhook URL on this screen">
      Email <a className="underline" href="mailto:support@looqstore.com?subject=My%20payment%20webhook%20URL">support@looqstore.com</a> with your shop address and we'll send it. Running your own server? It is your API address followed by /webhooks/tenant-payments/(shop id)/(razorpay or stripe).
    </Notice>
  );
}

const randomSecret = () => {
  const abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) => abc[n % abc.length]).join("");
};

function KeyCheck({ provider, currency, ready, blockedReason }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const run = async () => {
    setBusy(true);
    setResult(null);
    setResult(await checkKeys({ provider, currency }));
    setBusy(false);
  };
  const name = provider === "stripe" ? "Stripe" : "Razorpay";
  return (
    <>
      <p className="text-body text-ink-muted">
        This asks {name} to open a payment with your saved keys. Nobody is charged. It may add one order to your Orders list, already cancelled.
      </p>
      <div>
        <Button variant="secondary" loading={busy} disabled={!ready} onClick={run}>Check my keys</Button>
        {!ready && <p className="mt-2 text-caption text-ink-muted">{blockedReason}</p>}
      </div>
      <div aria-live="polite">
        {result?.ok && (
          <Notice tone="success" title={provider === "stripe" ? "Your secret key works" : "Your keys work"}>
            {name} accepted {provider === "stripe" ? "it" : "your Key ID and Key Secret"}. This check can't test the webhook{provider === "stripe" ? " or the publishable key" : ""}.
            {result.order && (result.cancelled ? ` Test order #${result.order} was cancelled.` : ` Cancel test order #${result.order} in Orders.`)}
          </Notice>
        )}
        {result && !result.ok && <Notice tone="error" title={result.title}>{result.detail}</Notice>}
      </div>
    </>
  );
}

function SecretStatus({ saved }) {
  return <Pill tone={saved ? "success" : "warning"}>{saved ? "Saved" : "Not saved yet"}</Pill>;
}

function GatewayGuide({ pay, setPay, errors, secrets, setSecrets, configured, webhookConfigured, webhookUrl, webhookLoading, currency, siteUrl, dirty, saved }) {
  const stripe = pay.provider === "stripe";
  const testMode = /^(pk|rzp)_test_/.test(pay.publishableKey);
  const [showHook, setShowHook] = useState(false);
  const set = (k) => (e) => setSecrets((s) => ({ ...s, [k]: e.target.value }));
  const secretName = stripe ? "Secret key" : "Key Secret";
  return (
    <ol className="flex flex-col gap-7">
      <Step n={1} title={stripe ? "Copy your two keys from Stripe" : "Get your Key ID and Key Secret"}>
        {stripe ? (
          <Lines>
            <li>Sign in at <Ext href="https://dashboard.stripe.com/apikeys">dashboard.stripe.com</Ext> and open <B>Developers → API keys</B>.</li>
            <li>Copy the <B>Publishable key</B> (starts pk_) and the <B>Secret key</B> (starts sk_).</li>
          </Lines>
        ) : (
          <Lines>
            <li>Sign in at <Ext href="https://dashboard.razorpay.com/">dashboard.razorpay.com</Ext>.</li>
            <li>Choose <B>Test</B> mode to try it out, or <B>Live</B> mode to take real money.</li>
            <li>Open <B>Account & Settings → Websites & API keys</B> and press <B>Generate Key</B>.</li>
            <li>Copy both now: <B>Razorpay shows the Key Secret only once</B>. Lost it? Use <B>Rotate secret</B> there.</li>
            <li>Live keys appear after Razorpay approves your website{siteUrl ? <> (give them <span className="[overflow-wrap:anywhere]">{siteUrl}</span>)</> : ""}. Razorpay says this takes about 3 working days.</li>
          </Lines>
        )}
        <Input label={stripe ? "Publishable key (pk_…)" : "Key ID (rzp_…)"} value={pay.publishableKey} onChange={(e) => setPay({ publishableKey: e.target.value.trim() })} autoComplete="off" spellCheck={false} error={errors.publishableKey} />
        <div>
          <Input label={secretName} type="password" autoComplete="new-password" spellCheck={false} value={secrets.secretKey} onChange={set("secretKey")} error={errors.secretKey} placeholder={configured ? "Saved. Type to replace" : `Paste your ${secretName}`} hint="Stored encrypted. Never shown again." />
          <p className="mt-2 flex items-center gap-2 text-caption text-ink-muted">{secretName}: <SecretStatus saved={configured} /></p>
        </div>
        {testMode && (
          <Notice tone="warning" title="These are test keys">
            Buyers can't pay real money, yet a test payment still marks an order Paid. Switch to live keys before you sell.
          </Notice>
        )}
        {!stripe && currency !== "INR" && (
          <Notice tone="info" title={`Your shop prices in ${currency}`}>
            Razorpay only takes {currency} once <B>International Payments</B> is switched on for your account (<B>Account & Settings → International payments</B>).
          </Notice>
        )}
      </Step>

      <Step n={2} title="Let your shop hear about payments (webhook)">
        <p className="text-body text-ink-muted">
          {stripe
            ? "Without this, Stripe orders never change to Paid."
            : "This is how Razorpay tells your shop a payment went through, even if the buyer closes the page early."}
        </p>
        <Lines>
          {stripe ? <li>In Stripe, open <B>Developers → Webhooks</B> and press <B>Add destination</B> (or <B>Add endpoint</B>).</li> : <li>In Razorpay, open <B>Account & Settings → Webhooks</B> and press <B>+ Add New Webhook</B>. Stay in the same mode (Test or Live) as your keys.</li>}
          <li>Paste this as the URL:</li>
        </Lines>
        <WebhookUrl url={webhookUrl} loading={webhookLoading} />
        <Lines>
          <li>{stripe ? "Choose exactly these events:" : <>Under <B>Active Events</B> tick exactly these:</>} <span className="mt-1 flex flex-wrap gap-1.5">{EVENTS[pay.provider].map((ev) => <code key={ev} className="break-all rounded-tile bg-tile px-2 py-0.5 text-[12.5px] text-ink">{ev}</code>)}</span></li>
          {stripe
            ? <li>Create it, open it, press <B>Reveal</B> under <B>Signing secret</B> and copy the value starting whsec_ into the box below.</li>
            : <li>The <B>webhook secret</B> is a password you make up (8 characters or more). It is not your Key Secret. Put the same one in Razorpay's <B>Secret</B> box and below, then press <B>Create Webhook</B>.</li>}
        </Lines>
        <div>
          <Input label={stripe ? "Signing secret (whsec_…)" : "Webhook secret"} type={showHook ? "text" : "password"} autoComplete="new-password" spellCheck={false} value={secrets.webhookSecret} onChange={set("webhookSecret")} placeholder={configured ? "Saved earlier? Leave blank to keep it" : "Paste it here"} />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {!stripe && <Button size="sm" variant="secondary" className="!h-11" onClick={() => { setShowHook(true); setSecrets((s) => ({ ...s, webhookSecret: randomSecret() })); }}>Make one for me</Button>}
            {!stripe && showHook && secrets.webhookSecret && <CopyButton text={secrets.webhookSecret} label="Copy secret" className="!h-11" />}
            {webhookConfigured !== undefined && <span className="flex items-center gap-2 text-caption text-ink-muted">Webhook secret: <SecretStatus saved={webhookConfigured} /></span>}
          </div>
          {!stripe && showHook && secrets.webhookSecret && <p className="mt-2 text-caption text-ink-muted">Copy it into Razorpay before you press Save changes: it is not shown again.</p>}
        </div>
      </Step>

      {!stripe && (
        <Step n={3} title="Keep automatic capture on">
          <p className="text-body text-ink-muted">
            In Razorpay, open <B>Account & Settings → Capture and refund settings</B> and check payments are captured automatically. A payment left uncaptured for 3 days is refunded to your buyer, even if the order looked paid.
          </p>
        </Step>
      )}

      <Step n={stripe ? 3 : 4} title="Press Save changes, then check your keys">
        <KeyCheck key={pay.provider} provider={pay.provider} currency={currency} ready={saved && !dirty}
          blockedReason={dirty ? "Save your changes first." : "Paste and save your keys first."} />
        <p className="text-body text-ink-muted">
          <B>Full rehearsal:</B> with test keys, buy something from your own shop.{" "}
          {stripe ? <>Pay with card 4242 4242 4242 4242, any future date and any CVC.</>
            : currency === "INR" ? <>Choose UPI and enter success@razorpay.</>
              : <>Pay with a card from <Ext href="https://razorpay.com/docs/payments/payments/test-card-details/">Razorpay's test cards</Ext>.</>}{" "}
          The order should show <B>Paid</B> in Orders.
        </p>
        <Notice tone="info" title="If keys are wrong later">
          Buyers see “The payment provider rejected the request” and no order is saved. Nothing alerts you, so check again whenever you change keys.
          A wrong webhook secret shows differently: an order stays Pending though the money arrived.
        </Notice>
      </Step>
    </ol>
  );
}

function Qr({ text }) {
  const m = qrMatrix(text);
  if (!m) return null;
  const n = m.length + 8;
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className="h-40 w-40 rounded-tile border border-border bg-white" role="img" aria-label="QR code for your UPI ID">
      {m.map((row, y) => row.map((on, x) => (on ? <rect key={`${x}-${y}`} x={x + 4} y={y + 4} width="1.02" height="1.02" fill="#111" /> : null)))}
    </svg>
  );
}

function UpiGuide({ pay, setPay, errors, storeName }) {
  const ok = isUpiId(pay.upiId);
  return (
    <ol className="flex flex-col gap-7">
      <Step n={1} title="Enter your UPI ID">
        <p className="text-body text-ink-muted">Find it in your UPI app (Google Pay, PhonePe, Paytm, your bank's app) on your profile. It looks like name@bank.</p>
        <Input label="UPI ID" placeholder="yourshop@bank" value={pay.upiId} onChange={(e) => setPay({ upiId: e.target.value.trim() })} autoComplete="off" spellCheck={false} error={errors.upiId} />
      </Step>
      <Step n={2} title="Check it is really yours">
        {ok ? (
          <>
            <p className="text-body text-ink-muted">Scan this with a UPI app. It should show your name. Don't pay, just close it.</p>
            <Qr text={`upi://pay?pa=${pay.upiId}&pn=${encodeURIComponent((storeName || "Store").slice(0, 40))}&cu=INR`} />
          </>
        ) : <p className="text-body text-ink-muted">Type your UPI ID above and a QR code appears here.</p>}
      </Step>
    </ol>
  );
}

function LinkGuide({ pay, setPay, errors }) {
  return (
    <ol className="flex flex-col gap-7">
      <Step n={1} title="Make a payment link">
        <Lines>
          <li>In your payment account (Razorpay Payment Links or Pages, Stripe Payment Links, PayPal.Me), create a link.</li>
          <li>Let the buyer <B>type the amount</B>. The link does not receive the order total, so check the amount you got matches the order.</li>
        </Lines>
        <Input label="Payment link" type="url" inputMode="url" placeholder="https://…" value={pay.paymentLink} onChange={(e) => setPay({ paymentLink: e.target.value.trim() })} error={errors.paymentLink} hint="Must start with https://" />
      </Step>
      <Step n={2} title="Open it once yourself">
        {isHttpsUrl(pay.paymentLink)
          ? <p className="text-body"><Ext href={pay.paymentLink}>Open my payment link</Ext> <span className="text-ink-muted">It should show your business name and ask for an amount.</span></p>
          : <p className="text-body text-ink-muted">Paste your link above to try it.</p>}
      </Step>
    </ol>
  );
}

/** Three small screens that say what a buyer meets, in the storefront's own words (pages/checkout/OwnPaymentCheckout.jsx). */
function BuyerPreview({ provider, storeName, currency }) {
  const store = storeName || "your shop";
  const total = formatMoney(24, currency);
  const gateway = provider === "razorpay" || provider === "stripe";
  const title = provider === "upi" ? "Pay with UPI" : provider === "stripe" ? "Pay by card" : "Pay online";
  const cta = provider === "upi" ? "Pay with UPI" : provider === "link" ? "Continue to payment" : "Pay now";
  const middle = {
    razorpay: ["Razorpay's window opens", `It shows ${store} and ${total}. The buyer picks a payment method your Razorpay account offers.`],
    stripe: ["Stripe's page opens", `A secure Stripe page for ${total}, titled with the order number and ${store}.`],
    upi: ["Their UPI app opens", `On a computer they see your UPI ID, ${total} and an order reference to type in.`],
    link: ["Your payment page opens", "It opens in a new tab. The buyer types the amount and the order reference."],
  }[provider];
  const after = gateway
    ? (provider === "stripe" ? ["Back in your shop", "They land on a summary of their order."] : ["“Payment received”", `${store} will confirm your order shortly.`])
    : ["They press “I have paid”", `Then “Thank you”. You check the money arrived and mark it Paid.`];
  const Frame = ({ n, head, children }) => (
    <li className="flex flex-col gap-2 rounded-card border border-border bg-surface p-3">
      <p className="text-caption text-ink-muted">{n}</p>
      <p className="text-label font-semibold text-ink">{head}</p>
      {children}
    </li>
  );
  return (
    <section aria-label="What your buyer sees" className="rounded-card bg-tile p-4">
      <h3 className="mb-3 text-label font-semibold text-ink">What your buyer sees</h3>
      <ol className="grid gap-3 sm:grid-cols-3">
        <Frame n="1. Checkout" head={title}>
          <span className="rounded-tile border border-border px-2 py-1.5 text-caption text-ink-muted">Name</span>
          <span className="rounded-tile border border-border px-2 py-1.5 text-caption text-ink-muted">Phone</span>
          <span className="rounded-tile bg-ink px-2 py-2 text-center text-caption font-semibold text-bg">{cta} · {total}</span>
        </Frame>
        <Frame n="2. Payment" head={middle[0]}><p className="text-caption text-ink-muted">{middle[1]}</p></Frame>
        <Frame n="3. Done" head={after[0]}><p className="text-caption text-ink-muted">{after[1]}</p></Frame>
      </ol>
      <p className="mt-2 text-caption text-ink-muted">Example amount.</p>
    </section>
  );
}

export default function PaymentSetup(props) {
  const { pay, setPay, errors, currency, storeName } = props;
  const provider = pay.provider;
  const money = MONEY[provider];
  const choose = (next) => {
    // a Razorpay key means nothing to Stripe and the other way round; secrets typed for one are never sent to the other.
    // Coming back to the saved provider brings its saved key back.
    const wrongFamily = (next === "razorpay" && pay.publishableKey.startsWith("pk_")) || (next === "stripe" && pay.publishableKey.startsWith("rzp_"));
    const back = props.savedKey?.provider === next && props.savedKey.publishableKey;
    setPay({ provider: next, ...(back ? { publishableKey: back } : wrongFamily ? { publishableKey: "" } : {}) });
    props.setSecrets({ secretKey: "", webhookSecret: "" });
  };
  return (
    <>
      <ProviderPicker value={provider} onChange={choose} upiBlocked={currency !== "INR"} error={errors.provider} />
      {currency !== "INR" && <p className="-mt-3 text-caption text-ink-muted">Direct UPI is off because your shop prices in {currency} and UPI only moves rupees.</p>}
      {money && (
        <div className="flex items-start gap-3 rounded-card border border-success/30 bg-success/10 p-4">
          <CheckCircle size={22} weight="fill" className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-body font-semibold text-ink">{money[0]}</p>
            <p className="text-body text-ink-muted">{money[1]}</p>
          </div>
        </div>
      )}
      {(provider === "razorpay" || provider === "stripe") && <GatewayGuide {...props} />}
      {provider === "upi" && <UpiGuide {...props} />}
      {provider === "link" && <LinkGuide {...props} />}
      {money && <BuyerPreview provider={provider} storeName={storeName} currency={currency} />}
      {money && (
        <p className="flex items-start gap-2 text-caption text-ink-muted">
          <WarningCircle size={16} className="mt-px shrink-0" aria-hidden="true" />
          Refunds and disputes are handled in your payment account. Marking an order “Refunded” here does not send money back.
        </p>
      )}
    </>
  );
}
