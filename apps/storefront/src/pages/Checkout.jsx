import { lazy, Suspense } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, ChatCircleText, CreditCard, Storefront } from "@phosphor-icons/react";
import { Skeleton } from "@looq-store/shared/ui";
import { useStore } from "../store/StoreProvider";
import usePageTitle from "../hooks/usePageTitle";
import Container from "../components/Container";

const HostedCheckout = lazy(() => import("./checkout/HostedCheckout"));
const ChatCheckout = lazy(() => import("./checkout/ChatCheckout"));
const OwnPaymentCheckout = lazy(() => import("./checkout/OwnPaymentCheckout"));

const VIEWS = { hosted: HostedCheckout, chat: ChatCheckout, ownPayment: OwnPaymentCheckout };

function describe(id, { store, config, methods }) {
  if (id === "chat") {
    const wa = config.orderModes.chat.whatsapp.enabled;
    const tg = config.orderModes.chat.telegram.enabled;
    const app = wa && tg ? "WhatsApp or Telegram" : tg && !wa ? "Telegram" : "WhatsApp";
    return { icon: ChatCircleText, title: `Order on ${app}`, text: `Send your order to ${store} in a chat. They confirm payment and delivery with you.` };
  }
  if (id === "ownPayment") {
    const p = config.orderModes.ownPayment.provider;
    return { icon: CreditCard, title: p === "upi" ? "Pay with UPI" : p === "stripe" ? "Pay by card" : "Pay online", text: `Pay ${store} directly. Payment goes to ${store}, not to looq.` };
  }
  return { icon: Storefront, title: "Checkout here", text: methods.includes("cod") ? "Enter your address and pay online or on delivery. You may be asked to sign in to place the order." : "Enter your address and pay at checkout. You may be asked to sign in to place the order." };
}

function ModeChooser({ orderModes, choose }) {
  usePageTitle("Checkout");
  const { config, source, cart } = useStore();
  const store = config.storeName || "the store";
  return (
    <Container size="narrow" className="py-8 sm:py-14">
      <div className="mx-auto max-w-xl">
        <h1 className="text-[28px] font-extrabold leading-9 tracking-[-0.02em] sm:text-[34px]">How would you like to order?</h1>
        <p className="mt-2 text-body text-ink-muted">Choose what suits you. No account is needed for chat or direct payment.</p>
        <ul className="mt-6 space-y-3">
          {orderModes.map((id) => {
            const d = describe(id, { store, config, methods: source.paymentMethods || [] });
            return (
              <li key={id}>
                <button type="button" onClick={() => choose(id)} className="flex w-full items-start gap-4 rounded-card border border-border bg-surface p-4 text-left transition-colors hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink sm:p-5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-tile bg-tile text-ink" aria-hidden="true"><d.icon size={24} /></span>
                  <span className="min-w-0">
                    <span className="block text-title">{d.title}</span>
                    <span className="mt-0.5 block text-body text-ink-muted">{d.text}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {cart.lines.length > 0 && <p className="mt-5 text-caption text-ink-muted">{cart.itemCount} {cart.itemCount === 1 ? "item" : "items"} in your bag.</p>}
      </div>
    </Container>
  );
}

/** Checkout entry: shows the order modes the store has enabled (hosted / chat / own payment) and renders the chosen one. */
export default function Checkout() {
  const { orderModes } = useStore();
  const [sp, setSp] = useSearchParams();
  const asked = sp.get("mode");
  const mode = orderModes.includes(asked) ? asked : orderModes.length === 1 ? orderModes[0] : null;

  const choose = (id) => setSp((p) => { const n = new URLSearchParams(p); n.set("mode", id); return n; });
  const back = () => setSp((p) => { const n = new URLSearchParams(p); n.delete("mode"); return n; });

  if (!mode) return <ModeChooser orderModes={orderModes} choose={choose} />;
  const View = VIEWS[mode];
  return (
    <>
      {orderModes.length > 1 && (
        <Container size="narrow" className="pt-4">
          <button type="button" onClick={back} className="ls-tap inline-flex items-center gap-1.5 rounded-tile py-1 text-label font-semibold text-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"><ArrowLeft size={14} aria-hidden="true" /> Other ways to order</button>
        </Container>
      )}
      <Suspense fallback={<Container size="narrow" className="py-10"><Skeleton className="h-48 w-full" rounded="rounded-card" /></Container>}><View /></Suspense>
    </>
  );
}
