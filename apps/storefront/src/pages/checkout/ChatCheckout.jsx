import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChatCircleText, Copy, PaperPlaneTilt, ShoppingBag, WhatsappLogo } from "@phosphor-icons/react";
import { Button, EmptyState, toast } from "@looq-store/shared/ui";
import { api } from "../../lib/api";
import { buildChatMessage, cleanLine, copyText, fillTemplate, newOrderRef, normaliseLines, openOrNavigate, tgShareUrl, tgUserUrl, waUrl } from "../../lib/chatOrder";
import { chatChannels, isTgUser } from "../../lib/orderModes";
import { useStore } from "../../store/StoreProvider";
import usePageTitle from "../../hooks/usePageTitle";
import Container from "../../components/Container";
import CustomerForm, { cleanCustomer, emptyCustomer, validateCustomer } from "./CustomerForm";
import OrderSent from "./OrderSent";
import Summary from "./Summary";

const hashOf = (link) => (link.includes("#") ? link.slice(link.indexOf("#") + 1) : "");

/** Delivers the cart to the store as a WhatsApp / Telegram message. Built entirely in the browser; the server copy is a bonus. */
export default function ChatCheckout() {
  const navigate = useNavigate();
  const { cart, cartLoaded, config, money, resetCart } = useStore();
  const chat = config.orderModes.chat;
  const channels = chatChannels(chat);
  const { collect } = chat;
  const store = cleanLine(config.storeName, 80) || "the store";
  const currency = cart.currency;
  const only = channels.length === 1 ? channels[0] : null;
  usePageTitle(only === "whatsapp" ? "Order on WhatsApp" : only === "telegram" ? "Order on Telegram" : "Order by chat");

  const [vals, setVals] = useState(emptyCustomer);
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(null);
  const ref = useRef(newOrderRef());
  const stamp = useRef(Date.now());

  const lines = useMemo(() => normaliseLines(cart.lines), [cart.lines]);
  const m = (n) => money(n, currency);
  const customer = useMemo(() => cleanCustomer(vals, collect), [vals, collect]);
  const preview = useMemo(
    () => (lines.length ? buildChatMessage({ template: chat.template, storeName: config.storeName, ref: ref.current, lines, total: cart.total, currency, customer, origin: window.location.origin, money: m, ts: stamp.current }) : null),
    [lines, chat.template, config.storeName, cart.total, currency, customer] // eslint-disable-line react-hooks/exhaustive-deps
  );

  if (sent) {
    const tgHint = sent.channel === "telegram" && sent.usedUser;
    return (
      <OrderSent
        message={fillTemplate(chat.confirmation, { store_name: store })}
        orderRef={sent.ref}
        hash={hashOf(sent.link)}
        actions={<Button variant="secondary" size="lg" icon={sent.channel === "whatsapp" ? WhatsappLogo : PaperPlaneTilt} onClick={() => openOrNavigate(sent.url)}>{sent.channel === "whatsapp" ? "Open WhatsApp again" : "Open Telegram again"}</Button>}
      >
        {tgHint && (
          <p role="status" className="rounded-tile bg-tile p-3 text-body text-ink">
            {sent.copied === false ? "We couldn't copy your message. Copy it below, then paste it in Telegram." : "Message copied, paste it in Telegram."}
          </p>
        )}
        <details className="rounded-tile border border-border p-3 text-body">
          <summary className="cursor-pointer text-label font-semibold">Your message</summary>
          <pre className="mt-2 whitespace-pre-wrap break-words font-inter text-caption text-ink-muted">{sent.text}</pre>
          <Button variant="secondary" size="sm" icon={Copy} className="mt-2" onClick={() => copyText(sent.text).then((ok) => toast[ok ? "success" : "error"](ok ? "Message copied" : "Couldn't copy"))}>Copy message</Button>
        </details>
      </OrderSent>
    );
  }

  if (cartLoaded && cart.lines.length === 0) {
    return <Container size="narrow" className="py-16"><EmptyState icon={ShoppingBag} title="Your cart is empty" description="Add something to your cart to order." actionLabel="Continue shopping" onAction={() => navigate("/shop")} /></Container>;
  }

  const send = (channel) => {
    const errs = validateCustomer(vals, collect);
    setErrors(errs);
    if (Object.keys(errs).length || !lines.length || !preview) return;
    const { text, link } = buildChatMessage({ template: chat.template, storeName: config.storeName, ref: ref.current, lines, total: cart.total, currency, customer, origin: window.location.origin, money: m, ts: stamp.current });
    const user = String(chat.telegram.username || "").replace(/^@/, "");
    const usedUser = channel === "telegram" && isTgUser(user);
    let url;
    let copying = null;
    if (channel === "whatsapp") url = waUrl(chat.whatsapp.number, text);
    else if (usedUser) { copying = copyText(text); url = tgUserUrl(user); }
    else url = tgShareUrl(link, text);
    openOrNavigate(url); // straight from the click, so pop-up blockers allow it

    // fire-and-forget copy for the owner's admin; the order already works without it
    api.recordChatOrder({
      ref: ref.current,
      items: lines.map((l) => ({ ...(l.productId ? { productId: l.productId } : { handle: l.handle }), ...(l.variantId ? { variantId: l.variantId } : {}), qty: l.qty })),
      customer: Object.fromEntries(Object.entries(customer).filter(([, v]) => v)),
      channel,
      total: cart.total,
    });
    setSent({ ref: ref.current, text, link, url, channel, usedUser });
    copying?.then((ok) => setSent((s) => (s ? { ...s, copied: ok } : s)));
    api.clearCart().catch(() => {}).finally(() => resetCart());
  };

  const wa = channels.includes("whatsapp");
  const tg = channels.includes("telegram");
  const title = only === "whatsapp" ? "Order on WhatsApp" : only === "telegram" ? "Order on Telegram" : "Order by chat";

  return (
    <Container size="narrow" className="py-6 sm:py-10">
      <h1 className="text-[28px] font-extrabold leading-9 tracking-[-0.02em] sm:text-[36px]">{title}</h1>
      <p className="mt-2 max-w-xl text-body text-ink-muted">Add your details, then send your order to {store} in a chat. They will confirm payment and delivery with you. No account needed.</p>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_400px] lg:gap-12">
        <form noValidate className="space-y-5" onSubmit={(e) => e.preventDefault()}>
          <CustomerForm values={vals} onChange={setVals} collect={collect} errors={errors} />

          {preview && (
            <details className="rounded-tile border border-border p-3 text-body">
              <summary className="-my-3.5 cursor-pointer py-3.5 text-label font-semibold">Preview your message</summary>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words font-inter text-caption text-ink-muted">{preview.text}</pre>
            </details>
          )}

          <div className={`grid gap-2 ${wa && tg ? "sm:grid-cols-2" : ""}`}>
            {wa && <Button size="lg" fullWidth icon={WhatsappLogo} onClick={() => send("whatsapp")}>Send on WhatsApp</Button>}
            {tg && <Button size="lg" fullWidth variant={wa ? "secondary" : "primary"} icon={PaperPlaneTilt} onClick={() => send("telegram")}>Send on Telegram</Button>}
          </div>
          {tg && chat.telegram.username && isTgUser(chat.telegram.username) && <p className="text-caption text-ink-muted">For Telegram we copy your message for you. Paste it in the chat that opens.</p>}
          <p className="flex items-start gap-2 text-caption text-ink-muted"><ChatCircleText size={16} className="mt-px shrink-0" aria-hidden="true" /> Your chat app opens with the message ready to send. Nothing is sent until you press send there.</p>
        </form>

        <aside aria-label="Order summary" className="h-fit rounded-card border border-border bg-surface p-5 lg:sticky lg:top-24">
          <h2 className="mb-4 text-title">Your order</h2>
          <Summary deliveryFee={cart.shipping} total={cart.total} currency={currency} />
        </aside>
      </div>
    </Container>
  );
}
