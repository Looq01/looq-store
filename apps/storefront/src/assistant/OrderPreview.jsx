import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { PaperPlaneTilt } from "@phosphor-icons/react";
import { buildChatMessage, newOrderRef, normaliseLines } from "../lib/chatOrder";
import { useStore } from "../store/StoreProvider";

/**
 * Shown in the assistant when the shopper's bag has items and the store takes chat / own-payment orders.
 * It only PREPARES: a read-only preview of the message and a button that opens the normal checkout page.
 * Nothing is sent, opened or paid from here: the shopper taps "Review and order" and finishes on the checkout page.
 */
export default function OrderPreview({ onNavigate }) {
  const navigate = useNavigate();
  const { cart, config, orderModes, money } = useStore();
  const chat = config.orderModes.chat;
  const lines = useMemo(() => normaliseLines(cart.lines), [cart.lines]);
  const wantsChat = orderModes.includes("chat");
  const preview = useMemo(() => {
    if (!wantsChat || !lines.length) return "";
    // placeholder ref + no personal details: those are added on the checkout page
    return buildChatMessage({ template: chat.template, storeName: config.storeName, ref: newOrderRef(), lines, total: cart.total, currency: cart.currency, customer: {}, origin: window.location.origin, money: (n) => money(n, cart.currency), ts: 0 }).text
      .replace(/https?:\/\/\S+\/o#\S+/g, "(order link added when you send)");
  }, [wantsChat, lines, chat.template, config.storeName, cart.total, cart.currency, money]);
  if (!lines.length || !(wantsChat || orderModes.includes("ownPayment"))) return null;
  return (
    <section aria-label="Your order" className="shrink-0 border-t border-border bg-tile/60 px-4 py-3">
      <p className="text-label font-semibold text-ink">{cart.itemCount} {cart.itemCount === 1 ? "item" : "items"} in your bag · {money(cart.total, cart.currency)}</p>
      {preview && (
        <details className="mt-1.5 text-caption text-ink-muted">
          <summary className="cursor-pointer font-semibold text-ink">Preview the message to the store</summary>
          <pre className="mt-1.5 max-h-32 overflow-auto whitespace-pre-wrap break-words font-inter">{preview}</pre>
        </details>
      )}
      <button type="button" onClick={() => { onNavigate?.(); navigate("/checkout"); }} className="mt-2 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-tile bg-ink px-3.5 py-1.5 text-[13px] font-semibold text-bg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
        <PaperPlaneTilt size={15} aria-hidden="true" /> Review and order
      </button>
      <p className="mt-1.5 text-[11px] leading-4 text-ink-muted">I can't send or pay for you. You confirm on the next page.</p>
    </section>
  );
}
