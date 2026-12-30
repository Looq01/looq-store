import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { ArrowSquareOut, CaretRight, ChatCircleText, CreditCard, Storefront } from "@phosphor-icons/react";
import { Button, Input, SkeletonBlock, Switch, toast } from "@looq-store/shared/ui";
import { api } from "../../lib/api";
import { useAdmin } from "../../lib/context";
import { errMsg, isHttpsUrl, useAsync, useStorefrontUrl } from "../../lib/util";
import {
  COLLECT_FIELDS, CONFIRMATION_PLACEHOLDERS, FIELD_RULES,
  cleanTelegramUsername, digitsOnly, isTelegramUsername, isUpiId, isWhatsappNumber, looksLikeSecretKey, paymentWebhookUrl, renderTemplate, sampleChatData, waLink,
} from "../../lib/orderModes";
import { useStorefrontDraft } from "../../lib/useStorefrontDraft";
import { Card, ErrorState, Notice, PageHeader, Pill, Segmented } from "../../components/common";
import TemplateField from "../../components/orders/TemplateField";
import MessageBuilder from "../../components/orders/MessageBuilder";
import PaymentSetup from "../../components/payments/PaymentSetup";

// demo included: the server allows chat orders there and the setup wizard can turn them on, so they must be editable here
const SHEET_SOURCES = ["gsheet", "excel", "csv", "demo"];

/**
 * What an owner types -> digits with country code. A 10-digit Indian mobile number gets 91; other countries start with +.
 * `{ number: "", error: "" }` for an empty value.
 */
export function normaliseWhatsapp(input) {
  const raw = String(input ?? "").trim();
  if (!raw) return { number: "", error: "" };
  const bad = (error) => ({ number: "", error });
  const help = "Enter your 10-digit mobile number. Outside India, start with + and your country code.";
  if (!/^\+?[\d\s().-]+$/.test(raw)) return bad(help);
  let d = digitsOnly(raw);
  let international = raw.startsWith("+");
  if (!international && d.startsWith("00")) { international = true; d = d.slice(2); }
  if (!international) {
    if (/^0[6-9]\d{9}$/.test(d)) d = d.slice(1);
    if (/^[6-9]\d{9}$/.test(d)) d = `91${d}`;
    return /^91[6-9]\d{9}$/.test(d) ? { number: d, error: "" } : bad(help);
  }
  if (d.startsWith("91") && !/^91[6-9]\d{9}$/.test(d)) return bad("An Indian mobile number is +91 followed by 10 digits.");
  return isWhatsappNumber(d) ? { number: d, error: "" } : bad(help);
}

export const prettyWhatsapp = (n) => (/^91\d{10}$/.test(n) ? `+91 ${n.slice(2, 7)} ${n.slice(7)}` : `+${n}`);

// an unusable typed value is kept in the draft so it shows as an error, but is never sent
const toPayload = (d) => {
  const { chat } = d.orderModes;
  const number = /^\d{8,15}$/.test(chat.whatsapp.number) ? chat.whatsapp.number : "";
  return { orderModes: { ...d.orderModes, chat: { ...chat, whatsapp: { ...chat.whatsapp, number } } } };
};

const KEY_ID = { razorpay: /^rzp_(test|live)_[A-Za-z0-9]{6,40}$/, stripe: /^pk_(test|live)_[A-Za-z0-9]{10,200}$/ };

/** All blocking problems for the enabled modes. `ctx` adds what only the page knows: shop currency, saved keys, typed secrets. */
export function modeErrors(om, { currency, configured, savedKeyId, typedSecret } = {}) {
  const e = {};
  const c = om.chat;
  if (c.enabled) {
    if (!c.whatsapp.enabled && !c.telegram.enabled) e.chatChannel = "Turn on WhatsApp or Telegram for chat orders.";
    if (c.whatsapp.enabled && !isWhatsappNumber(c.whatsapp.number)) e.whatsapp = "Enter your 10-digit mobile number. Outside India, start with + and your country code.";
    if (c.telegram.enabled && !isTelegramUsername(c.telegram.username)) e.telegram = "Enter your Telegram username (5 to 32 letters, numbers or underscores).";
    if (!c.template.trim()) e.template = "The message template can't be empty.";
    if (!c.confirmation.trim()) e.confirmation = "Write a short confirmation message.";
  }
  const p = om.ownPayment;
  if (p.enabled) {
    if (p.provider === "none") e.provider = "Choose a payment provider.";
    if (p.provider === "upi" && !isUpiId(p.upiId)) e.upiId = "Enter a valid UPI id such as shop@bank.";
    if (p.provider === "link" && !isHttpsUrl(p.paymentLink)) e.paymentLink = "Enter your payment link. It must start with https://";
    if (p.provider === "upi" && currency && currency !== "INR") e.upiId = `UPI only moves rupees and your shop prices in ${currency}. Choose another way to be paid.`;
    if (p.provider === "razorpay" || p.provider === "stripe") {
      if (!p.publishableKey.trim()) e.publishableKey = p.provider === "razorpay" ? "Enter your Key ID." : "Enter your Publishable key.";
      else if (!KEY_ID[p.provider].test(p.publishableKey)) e.publishableKey = p.provider === "razorpay" ? "A Key ID starts with rzp_test_ or rzp_live_." : "A Publishable key starts with pk_test_ or pk_live_.";
      if (configured === false && !typedSecret) e.secretKey = p.provider === "razorpay" ? "Paste your Key Secret." : "Paste your Secret key.";
      else if (p.provider === "razorpay" && p.publishableKey && savedKeyId && savedKeyId !== p.publishableKey && !typedSecret) e.secretKey = "You changed the Key ID, so paste its Key Secret too.";
    }
  }
  if (p.publishableKey && looksLikeSecretKey(p.publishableKey)) e.publishableKey = "That looks like a secret key. Only paste the publishable key here.";
  if (p.paymentLink && !isHttpsUrl(p.paymentLink)) e.paymentLink = "The payment link must start with https://";
  if (p.upiId && !isUpiId(p.upiId)) e.upiId = "Enter a valid UPI id such as shop@bank.";
  return e;
}

function ModeCard({ icon: Icon, title, description, enabled, onToggle, locked, lockedHint, children, badge, setup }) {
  return (
    <Card as="section">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-tile bg-tile text-ink"><Icon size={22} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="flex flex-wrap items-center gap-2 text-[1.0625rem] font-semibold text-ink">{title}{badge}</h2>
              <p className="mt-0.5 text-label text-ink-muted">{description}</p>
            </div>
            <Switch checked={enabled} onChange={onToggle} disabled={locked} aria-label={`${title} on or off`} />
          </div>
          {locked && lockedHint && <p className="mt-2 text-caption text-ink-muted">{lockedHint}</p>}
        </div>
      </div>
      {enabled && children && <div className="mt-5 flex flex-col gap-5 border-t border-border pt-5">{children}</div>}
      {!enabled && setup && <div className="mt-4 sm:pl-[52px]">{setup}</div>}
    </Card>
  );
}

function ChatConfig({ chat, setChat, errors, storeName, siteUrl, currency }) {
  const data = useMemo(() => sampleChatData(storeName, siteUrl, chat.collect, currency), [storeName, siteUrl, chat.collect, currency]);
  const msg = renderTemplate(chat.template, data);
  const confirmation = renderTemplate(chat.confirmation, data);
  const number = chat.whatsapp.number;
  const waOk = isWhatsappNumber(number);
  const tgOk = isTelegramUsername(chat.telegram.username);

  // the box shows what the owner typed; the draft holds the normalised digits
  const [typed, setTyped] = useState(null); // { text, number }
  const bare = /^[6-9]\d{9}$/.test(number); // saved earlier without a country code (or a short foreign number)
  const shown = typed && typed.number === number ? typed.text : !number || bare || number.startsWith("+") ? number : `+${number}`;
  const setNumber = (text) => {
    const next = !text.trim() ? "" : normaliseWhatsapp(text).number || `+${digitsOnly(text)}`;
    setTyped({ text, number: next });
    setChat({ whatsapp: { ...chat.whatsapp, number: next } });
  };

  // never leave a problem hidden behind the closed disclosure
  const hiddenError = !!(errors.chatChannel || errors.telegram || errors.template || errors.confirmation);
  const [more, setMore] = useState(hiddenError);
  useEffect(() => { if (hiddenError) setMore(true); }, [hiddenError]);

  return (
    <>
      {chat.whatsapp.enabled ? (
        <div className="flex max-w-md flex-col gap-3">
          <Input label="WhatsApp number for orders" type="tel" inputMode="tel" placeholder="98765 43210" value={shown}
            onChange={(e) => setNumber(e.target.value.slice(0, 24))} error={errors.whatsapp}
            hint={waOk && !bare ? `Orders go to ${prettyWhatsapp(number)}.` : "10-digit mobile number — we add +91. Outside India, start with + and your country code."} />
          {bare && !(typed && typed.number === number) && (
            <Notice tone="warning" title="Is this an Indian number? It has no country code" action={<Button size="sm" variant="secondary" onClick={() => setNumber(number)}>Use {prettyWhatsapp(`91${number}`)}</Button>}>
              Without the country code the WhatsApp link will not reach you.
            </Notice>
          )}
          {waOk && !bare && (
            <a href={waLink(number, `Test message from ${storeName || "my store"} admin`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-label font-medium text-ink underline underline-offset-2">
              Test link: wa.me/{number} <ArrowSquareOut size={14} aria-hidden="true" />
            </a>
          )}
        </div>
      ) : (
        <p className="text-body text-ink-muted">WhatsApp is switched off for chat orders. You can turn it on under “Customise the message”.</p>
      )}

      <button type="button" aria-expanded={more} onClick={() => setMore((o) => !o)}
        className="inline-flex items-center gap-2 self-start rounded-tile text-label font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink">
        <CaretRight size={16} className={`transition-transform duration-200 ${more ? "rotate-90" : ""}`} aria-hidden="true" />
        Customise the message
      </button>

      {more && (
      <>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-card border border-border p-4">
          <Switch label="WhatsApp" description="Opens WhatsApp (app on phones, WhatsApp Web on computers)." checked={chat.whatsapp.enabled} onChange={(v) => setChat({ whatsapp: { ...chat.whatsapp, enabled: v } })} />
        </div>
        <div className="flex flex-col gap-3 rounded-card border border-border p-4">
          <Switch label="Telegram" description="Opens Telegram with the order text ready to send." checked={chat.telegram.enabled} onChange={(v) => setChat({ telegram: { ...chat.telegram, enabled: v } })} />
          {chat.telegram.enabled && (
            <>
              <Input label="Telegram username" prefix="@" placeholder="yourstore" value={chat.telegram.username}
                onChange={(e) => setChat({ telegram: { ...chat.telegram, username: cleanTelegramUsername(e.target.value).slice(0, 32) } })}
                error={errors.telegram} hint="Without the @." />
              {tgOk && (
                <a href={`https://t.me/${encodeURIComponent(chat.telegram.username)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-label font-medium text-ink underline underline-offset-2">
                  Test link: t.me/{chat.telegram.username} <ArrowSquareOut size={14} aria-hidden="true" />
                </a>
              )}
            </>
          )}
        </div>
      </div>
      {errors.chatChannel && <p role="alert" className="text-label text-danger">{errors.chatChannel}</p>}

      <div>
        <h3 className="mb-1 text-label font-semibold text-ink">What to ask the shopper</h3>
        <p className="mb-3 text-caption text-ink-muted">Required fields must be filled before the chat opens. Optional fields can be skipped. Off fields are not shown.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {COLLECT_FIELDS.map((f) => (
            <div key={f.key} className="flex items-center justify-between gap-3 rounded-tile border border-border px-3 py-2">
              <span className="text-body text-ink">{f.label}</span>
              <Segmented label={`${f.label} rule`} value={chat.collect[f.key]} onChange={(v) => setChat({ collect: { ...chat.collect, [f.key]: v } })} options={FIELD_RULES} />
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <MessageBuilder value={chat.template} onChange={(template) => setChat({ template })} storeName={storeName} collect={chat.collect} sample={data} error={errors.template} />
        <div className="min-w-0 lg:sticky lg:top-36 lg:self-start">
          <h3 className="mb-2 text-label font-semibold text-ink">What you'll receive (sample order)</h3>
          <div className="rounded-card bg-tile p-3">
            <p className="whitespace-pre-wrap break-words rounded-card rounded-tr-sm bg-surface px-3.5 py-2.5 text-body text-ink shadow-sm">{msg || "Nothing to show yet."}</p>
          </div>
          <p className="mt-2 text-caption text-ink-muted">Details the shopper leaves empty are left out. Each real order has its own link.</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <TemplateField label="Confirmation message" value={chat.confirmation} onChange={(confirmation) => setChat({ confirmation })} placeholders={CONFIRMATION_PLACEHOLDERS} rows={3} maxLength={500} error={errors.confirmation} hint="Shown to the shopper after they send the order." />
        <div className="min-w-0">
          <h3 className="mb-2 text-label font-semibold text-ink">Preview</h3>
          <p className="whitespace-pre-wrap break-words rounded-card border border-success/30 bg-success/10 px-3.5 py-2.5 text-body text-ink">{confirmation || "Nothing to show yet."}</p>
        </div>
      </div>
      </>
      )}
    </>
  );
}

export default function OrderModes() {
  const { info, tenant } = useAdmin();
  const [siteUrl] = useStorefrontUrl();
  const f = useStorefrontDraft({ toPayload });
  const prov = useAsync(() => api.paymentsProvider().catch(() => null), []);
  const bill = useAsync(() => api.billing().catch(() => null), []);
  const [secrets, setSecrets] = useState({ secretKey: "", webhookSecret: "" });
  const [busy, setBusy] = useState(false);
  const { draft, q } = f;

  const sheet = SHEET_SOURCES.includes(info?.source) && tenant?.backend !== "medusa";
  const secretsTyped = !!(secrets.secretKey || secrets.webhookSecret);
  const dirty = f.dirty || secretsTyped;
  const om = draft?.orderModes;
  const currency = info?.currency || "USD";
  const provider = om?.ownPayment.provider;
  // secrets are kept per provider: a saved Razorpay secret says nothing about Stripe
  const configured = prov.data ? prov.data.provider === provider && !!prov.data.secretConfigured : om?.ownPayment.secretConfigured;
  const savedKeyId = prov.data && prov.data.provider === provider ? prov.data.publishableKey : "";
  const errors = useMemo(() => (om ? modeErrors(om, { currency, configured, savedKeyId, typedSecret: !!secrets.secretKey }) : {}), [om, currency, configured, savedKeyId, secrets.secretKey]);

  // a fresh form is not full of red: "you left this empty" waits until Save has been pressed once
  const [attempted, setAttempted] = useState(false);
  useEffect(() => { setAttempted(false); }, [provider]);
  const payErrors = useMemo(() => {
    if (attempted || !om) return errors;
    const p = om.ownPayment;
    const started = { publishableKey: !!p.publishableKey, secretKey: !!p.publishableKey && !!savedKeyId && savedKeyId !== p.publishableKey, upiId: !!p.upiId, paymentLink: !!p.paymentLink };
    return Object.fromEntries(Object.entries(errors).filter(([k]) => started[k] !== false));
  }, [attempted, errors, om, savedKeyId]);

  // Integrations links here with #payments: bring the payment card into view once it exists
  const payRef = useRef(null);
  const { hash } = useLocation();
  const loaded = !!draft;
  useEffect(() => {
    if (!loaded || hash !== "#payments") return undefined;
    const t = setTimeout(() => payRef.current?.scrollIntoView({ block: "start" }), 250);
    return () => clearTimeout(t);
  }, [loaded, hash]);

  if (q.error && !draft) return (<><PageHeader title="Orders" /><Card><ErrorState error={q.error} onRetry={q.reload} title="Couldn't load order settings" /></Card></>);
  if (!draft) return <div role="status" aria-label="Loading" className="flex flex-col gap-4"><SkeletonBlock className="h-9 w-56" rounded="rounded-pill" /><SkeletonBlock className="h-40 w-full" rounded="rounded-card" /><SkeletonBlock className="h-40 w-full" rounded="rounded-card" /></div>;

  const setMode = (key, patch) => f.setDraft((d) => ({ ...d, orderModes: { ...d.orderModes, [key]: { ...d.orderModes[key], ...patch } } }));
  const enabledCount = [om.hosted.enabled, om.chat.enabled, om.ownPayment.enabled].filter(Boolean).length;
  const lockHint = "At least one order mode must stay on.";
  const lastOn = (on) => on && enabledCount === 1;
  const onlineHere = info?.paymentMethods?.includes("razorpay");

  const save = async () => {
    const first = Object.values(errors)[0];
    if (first) { setAttempted(true); toast.error(first); return; }
    if (enabledCount === 0) { toast.error(lockHint); return; }
    setBusy(true);
    try {
      // secrets go first: if one is refused, the shop must not start offering a payment method that can't take money
      const gateway = provider === "razorpay" || provider === "stripe";
      if (secretsTyped && gateway) {
        const body = { provider, publishableKey: om.ownPayment.publishableKey };
        if (secrets.secretKey) body.secretKey = secrets.secretKey;
        if (secrets.webhookSecret) body.webhookSecret = secrets.webhookSecret;
        try {
          await api.savePaymentsProvider(body);
          toast.success("Secrets saved");
        } catch (e) { toast.error(errMsg(e, "Couldn't save the secrets")); return; }
        setSecrets({ secretKey: "", webhookSecret: "" });
      }
      if (f.dirty) { const res = await f.save("Order settings saved"); if (!res) return; }
      else f.reload().catch(() => {});
      prov.reload();
    } finally { setBusy(false); }
  };

  const discard = () => { f.discard(); setSecrets({ secretKey: "", webhookSecret: "" }); };

  return (
    <>
      <PageHeader title="Orders & payments" description="Choose how shoppers order from you and how you get paid. You can turn on more than one way." />

      {sheet && (
        <div className="sticky top-16 z-20 -mx-4 mb-5 border-b border-border bg-surface/90 px-4 py-2.5 backdrop-blur lg:-mx-8 lg:px-8">
          <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-label text-ink-muted" aria-live="polite">
              <span className={`h-2 w-2 rounded-full ${dirty ? "bg-warning" : "bg-success"}`} aria-hidden="true" />
              {dirty ? "Unsaved changes" : "All changes saved"}
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" disabled={!dirty || busy} onClick={discard}>Discard</Button>
              <Button loading={busy || f.saving} success={f.okFlag} onSuccessDone={() => f.setOkFlag(false)} disabled={!dirty} onClick={save}>Save changes</Button>
            </div>
          </div>
        </div>
      )}

      <div className="flex max-w-4xl flex-col gap-6">
        {sheet && (
          <Notice tone="info" title="Your money comes straight to you">
            With chat orders and your own payment account, buyers pay you directly. looq store only passes the order along and never touches the money.
          </Notice>
        )}

        {!sheet && (
          <Notice tone="info" title="Hosted checkout only">
            {info?.label || "This store"} uses the platform checkout, so chat orders and your own payment provider aren't available. Those options are for Google Sheet, Excel and CSV stores.
          </Notice>
        )}

        <ModeCard icon={Storefront} title="Hosted checkout" badge={!sheet ? <Pill tone="success">Always on</Pill> : null}
          description={onlineHere
            ? "The standard looq checkout. Online payments made here are collected by the account set up on this server, not by the keys you add below."
            : "The standard looq checkout with cash on delivery. To take payment online, set up your own payment account below."}
          enabled={sheet ? om.hosted.enabled : true} onToggle={(v) => setMode("hosted", { enabled: v })} locked={!sheet || lastOn(om.hosted.enabled)} lockedHint={sheet ? lockHint : "Hosted checkout is the only order mode for this store."} />

        {sheet && (
          <>
            <ModeCard icon={ChatCircleText} title="Chat order" description="Shoppers send their order to you on WhatsApp or Telegram. You confirm it, collect payment your own way and fulfil it."
              enabled={om.chat.enabled} onToggle={(v) => setMode("chat", { enabled: v })} locked={lastOn(om.chat.enabled)} lockedHint={lockHint}>
              <ChatConfig chat={om.chat} setChat={(patch) => setMode("chat", patch)} errors={errors} storeName={draft.storeName} siteUrl={siteUrl} currency={currency} />
            </ModeCard>

            <div id="payments" ref={payRef} className="scroll-mt-36">
              <ModeCard icon={CreditCard} title="Online payments to you" description="Shoppers pay your own Razorpay, Stripe, UPI ID or payment link."
                enabled={om.ownPayment.enabled} onToggle={(v) => setMode("ownPayment", { enabled: v })} locked={lastOn(om.ownPayment.enabled)} lockedHint={lockHint}
                setup={<Button variant="secondary" onClick={() => setMode("ownPayment", { enabled: true })}>Set up online payments</Button>}>
                <PaymentSetup pay={om.ownPayment} setPay={(patch) => setMode("ownPayment", patch)} errors={payErrors} secrets={secrets} setSecrets={setSecrets} savedKey={prov.data}
                  configured={!!configured} webhookConfigured={prov.data && prov.data.provider === provider ? prov.data.webhookConfigured : undefined}
                  webhookUrl={paymentWebhookUrl(provider, prov.data, bill.data)} webhookLoading={prov.loading || bill.loading}
                  currency={currency} storeName={draft.storeName} siteUrl={siteUrl} dirty={dirty} saved={!!configured && !!om.ownPayment.publishableKey} />
              </ModeCard>
            </div>
          </>
        )}
      </div>
    </>
  );
}
