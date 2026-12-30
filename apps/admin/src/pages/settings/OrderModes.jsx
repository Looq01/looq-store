import { useEffect, useMemo, useState } from "react";
import { ArrowSquareOut, CaretRight, ChatCircleText, CreditCard, ShieldCheck, Storefront } from "@phosphor-icons/react";
import { Button, Input, SkeletonBlock, Switch, toast } from "@looq-store/shared/ui";
import { api } from "../../lib/api";
import { useAdmin } from "../../lib/context";
import { errMsg, isHttpsUrl, useAsync, useStorefrontUrl } from "../../lib/util";
import {
  CHAT_PLACEHOLDERS, COLLECT_FIELDS, CONFIRMATION_PLACEHOLDERS, FIELD_RULES, PROVIDERS,
  cleanTelegramUsername, digitsOnly, isTelegramUsername, isUpiId, isWhatsappNumber, looksLikeSecretKey, renderTemplate, sampleChatData, waLink,
} from "../../lib/orderModes";
import { useStorefrontDraft } from "../../lib/useStorefrontDraft";
import { Card, ErrorState, Labeled, MiniSelect, Notice, PageHeader, Pill, Segmented } from "../../components/common";
import TemplateField from "../../components/orders/TemplateField";
import MessageBuilder from "../../components/orders/MessageBuilder";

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

/** All blocking problems for the enabled modes. */
export function modeErrors(om) {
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
    if ((p.provider === "razorpay" || p.provider === "stripe") && !p.publishableKey.trim()) e.publishableKey = "Enter your publishable key.";
  }
  if (p.publishableKey && looksLikeSecretKey(p.publishableKey)) e.publishableKey = "That looks like a secret key. Only paste the publishable key here.";
  if (p.paymentLink && !isHttpsUrl(p.paymentLink)) e.paymentLink = "The payment link must start with https://";
  if (p.upiId && !isUpiId(p.upiId)) e.upiId = "Enter a valid UPI id such as shop@bank.";
  return e;
}

function ModeCard({ icon: Icon, title, description, enabled, onToggle, locked, lockedHint, children, badge }) {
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
    </Card>
  );
}

function ChatConfig({ chat, setChat, errors, storeName, siteUrl }) {
  const data = useMemo(() => sampleChatData(storeName, siteUrl, chat.collect), [storeName, siteUrl, chat.collect]);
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

function PaymentConfig({ pay, setPay, errors, secrets, setSecrets, configured }) {
  const needsKeys = pay.provider === "razorpay" || pay.provider === "stripe";
  const keyLabel = pay.provider === "stripe" ? "Publishable key (pk_…)" : "Key id (rzp_…)";
  return (
    <>
      <Labeled label="Payment provider" error={errors.provider}>
        {(id) => <MiniSelect id={id} value={pay.provider} onChange={(provider) => setPay({ provider })} options={PROVIDERS} className="!h-11 max-w-xs" />}
      </Labeled>

      {pay.provider === "none" && <p className="text-body text-ink-muted">Pick a provider to continue.</p>}

      {needsKeys && (
        <>
          <Input label={keyLabel} value={pay.publishableKey} onChange={(e) => setPay({ publishableKey: e.target.value.trim() })} autoComplete="off" spellCheck={false} error={errors.publishableKey} hint="Public key only. It is safe to show in the browser." />
          <div className="rounded-card border border-border p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h3 className="text-label font-semibold text-ink">Secrets</h3>
              <Pill tone={configured ? "success" : "warning"}>{configured ? "Configured" : "Not configured"}</Pill>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Secret key" type="password" autoComplete="new-password" spellCheck={false} value={secrets.secretKey} onChange={(e) => setSecrets((s) => ({ ...s, secretKey: e.target.value }))} placeholder={configured ? "Saved. Type to replace" : "Paste your secret key"} />
              <Input label="Webhook secret" type="password" autoComplete="new-password" spellCheck={false} value={secrets.webhookSecret} onChange={(e) => setSecrets((s) => ({ ...s, webhookSecret: e.target.value }))} placeholder={configured ? "Saved. Type to replace" : "Paste your webhook secret"} hint="From your payment provider's dashboard, under Webhooks. It lets us confirm that a payment really happened." />
            </div>
            <p className="mt-3 text-caption text-ink-muted">Secrets are stored encrypted on the looq server, are write-only and are never shown again. Leave blank to keep what is saved. They are sent only when you press Save.</p>
          </div>
        </>
      )}

      {pay.provider === "upi" && <Input label="UPI id" placeholder="yourshop@bank" value={pay.upiId} onChange={(e) => setPay({ upiId: e.target.value.trim() })} autoComplete="off" spellCheck={false} error={errors.upiId} hint="Shoppers get a UPI payment request to this id. You confirm the money arrived and mark the order paid." />}
      {pay.provider === "link" && <Input label="Payment link" type="url" inputMode="url" placeholder="https://rzp.io/l/yourshop" value={pay.paymentLink} onChange={(e) => setPay({ paymentLink: e.target.value.trim() })} error={errors.paymentLink} hint="A hosted payment page (Razorpay, Stripe or similar). Must be https." />}
    </>
  );
}

export default function OrderModes() {
  const { info, tenant } = useAdmin();
  const [siteUrl] = useStorefrontUrl();
  const f = useStorefrontDraft({ toPayload });
  const prov = useAsync(() => api.paymentsProvider().catch(() => null), []);
  const [secrets, setSecrets] = useState({ secretKey: "", webhookSecret: "" });
  const [busy, setBusy] = useState(false);
  const { draft, q } = f;

  const sheet = SHEET_SOURCES.includes(info?.source) && tenant?.backend !== "medusa";
  const secretsTyped = !!(secrets.secretKey || secrets.webhookSecret);
  const dirty = f.dirty || secretsTyped;
  const om = draft?.orderModes;
  const errors = useMemo(() => (om ? modeErrors(om) : {}), [om]);

  if (q.error && !draft) return (<><PageHeader title="Orders" /><Card><ErrorState error={q.error} onRetry={q.reload} title="Couldn't load order settings" /></Card></>);
  if (!draft) return <div role="status" aria-label="Loading" className="flex flex-col gap-4"><SkeletonBlock className="h-9 w-56" rounded="rounded-pill" /><SkeletonBlock className="h-40 w-full" rounded="rounded-card" /><SkeletonBlock className="h-40 w-full" rounded="rounded-card" /></div>;

  const setMode = (key, patch) => f.setDraft((d) => ({ ...d, orderModes: { ...d.orderModes, [key]: { ...d.orderModes[key], ...patch } } }));
  const enabledCount = [om.hosted.enabled, om.chat.enabled, om.ownPayment.enabled].filter(Boolean).length;
  const lockHint = "At least one order mode must stay on.";
  const lastOn = (on) => on && enabledCount === 1;
  const configured = prov.data?.secretConfigured ?? om.ownPayment.secretConfigured;

  const save = async () => {
    const first = Object.values(errors)[0];
    if (first) { toast.error(first); return; }
    if (enabledCount === 0) { toast.error(lockHint); return; }
    setBusy(true);
    try {
      if (f.dirty) { const res = await f.save("Order settings saved"); if (!res) return; }
      if (secretsTyped) {
        const body = { provider: om.ownPayment.provider };
        if (secrets.secretKey) body.secretKey = secrets.secretKey;
        if (secrets.webhookSecret) body.webhookSecret = secrets.webhookSecret;
        try {
          await api.savePaymentsProvider(body);
          toast.success("Secrets saved");
        } catch (e) { toast.error(errMsg(e, "Couldn't save the secrets")); return; }
        setSecrets({ secretKey: "", webhookSecret: "" });
        prov.reload();
        f.reload().catch(() => {});
      }
    } finally { setBusy(false); }
  };

  const discard = () => { f.discard(); setSecrets({ secretKey: "", webhookSecret: "" }); };

  return (
    <>
      <PageHeader title="Orders" description="Choose how shoppers place orders in your store. You can turn on more than one way." />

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
          <Notice tone="info" title="looq never handles money for Google Sheet stores">
            With chat orders and your own payment provider, money goes straight from your customer to you. looq only passes the order along, and you confirm payment and mark orders paid in the Orders page.
          </Notice>
        )}

        {!sheet && (
          <Notice tone="info" title="Hosted checkout only">
            {info?.label || "This store"} uses the platform checkout, so chat orders and your own payment provider aren't available. Those options are for Google Sheet, Excel and CSV stores.
          </Notice>
        )}

        <ModeCard icon={Storefront} title="Hosted checkout" badge={!sheet ? <Pill tone="success">Always on</Pill> : null}
          description="The standard looq checkout: cash on delivery and the payment methods set up on the platform."
          enabled={sheet ? om.hosted.enabled : true} onToggle={(v) => setMode("hosted", { enabled: v })} locked={!sheet || lastOn(om.hosted.enabled)} lockedHint={sheet ? lockHint : "Hosted checkout is the only order mode for this store."} />

        {sheet && (
          <>
            <ModeCard icon={ChatCircleText} title="Chat order" description="Shoppers send their order to you on WhatsApp or Telegram. You confirm it, collect payment your own way and fulfil it."
              enabled={om.chat.enabled} onToggle={(v) => setMode("chat", { enabled: v })} locked={lastOn(om.chat.enabled)} lockedHint={lockHint}>
              <ChatConfig chat={om.chat} setChat={(patch) => setMode("chat", patch)} errors={errors} storeName={draft.storeName} siteUrl={siteUrl} />
            </ModeCard>

            <ModeCard icon={CreditCard} title="Own payment provider" description="Shoppers pay on your own Razorpay, Stripe, UPI id or payment link. The money never touches looq."
              enabled={om.ownPayment.enabled} onToggle={(v) => setMode("ownPayment", { enabled: v })} locked={lastOn(om.ownPayment.enabled)} lockedHint={lockHint}>
              <PaymentConfig pay={om.ownPayment} setPay={(patch) => setMode("ownPayment", patch)} errors={errors} secrets={secrets} setSecrets={setSecrets} configured={configured} />
              <div className="flex items-start gap-3 rounded-card bg-tile p-4 text-body text-ink">
                <ShieldCheck size={22} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
                <p><span className="font-semibold">looq never handles money for Google Sheet stores.</span> <span className="text-ink-muted">You handle refunds, disputes and settlement with your own provider. We only record the order so you can follow it up.</span></p>
              </div>
            </ModeCard>
          </>
        )}
      </div>
    </>
  );
}
