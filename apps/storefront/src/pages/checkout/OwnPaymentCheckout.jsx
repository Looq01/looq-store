import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bank, Copy, CreditCard, DeviceMobile, Link as LinkIcon, ShieldCheck, ShoppingBag, WarningCircle } from "@phosphor-icons/react";
import { Button, EmptyState, toast } from "@looq-store/shared/ui";
import { api } from "../../lib/api";
import { cleanLine, copyText, isMobileDevice, linkWithRef, newOrderRef, normaliseLines, openOrNavigate, orderLink, upiUrl } from "../../lib/chatOrder";
import { useStore } from "../../store/StoreProvider";
import usePageTitle from "../../hooks/usePageTitle";
import Container from "../../components/Container";
import CustomerForm, { cleanCustomer, emptyCustomer, validateCustomer } from "./CustomerForm";
import OrderSent from "./OrderSent";
import Summary from "./Summary";

const hashOf = (link) => (link.includes("#") ? link.slice(link.indexOf("#") + 1) : "");

let razorpayLoading = null;
/** Razorpay's checkout.js, fetched the first time a shopper pays (never on page load). */
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!razorpayLoading) {
    razorpayLoading = new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = "https://checkout.razorpay.com/v1/checkout.js";
      el.async = true;
      el.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error("razorpay")));
      el.onerror = () => reject(new Error("razorpay"));
      document.head.appendChild(el);
    }).catch((e) => { razorpayLoading = null; throw e; });
  }
  return razorpayLoading;
}

const PROVIDER = {
  upi: { title: "Pay with UPI", icon: DeviceMobile, cta: "Pay with UPI" },
  link: { title: "Pay online", icon: LinkIcon, cta: "Continue to payment" },
  razorpay: { title: "Pay online", icon: CreditCard, cta: "Pay now" },
  stripe: { title: "Pay by card", icon: CreditCard, cta: "Pay now" },
};

function CopyRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-tile bg-tile px-3 py-2">
      <div className="min-w-0"><p className="text-caption text-ink-muted">{label}</p><p className="select-all break-all font-mono text-body text-ink">{value}</p></div>
      <Button variant="secondary" size="sm" icon={Copy} onClick={() => copyText(value).then((ok) => toast[ok ? "success" : "error"](ok ? "Copied" : "Couldn't copy"))} aria-label={`Copy ${label}`}>Copy</Button>
    </div>
  );
}

/** The store's own payment: UPI intent / payment link / their Razorpay or Stripe account. looq never touches the money. */
export default function OwnPaymentCheckout() {
  const navigate = useNavigate();
  const { cart, cartLoaded, config, money, resetCart } = useStore();
  const own = config.orderModes.ownPayment;
  const provider = own.provider;
  const meta = PROVIDER[provider] || PROVIDER.link;
  const store = cleanLine(config.storeName, 80) || "the store";
  const currency = cart.currency;
  usePageTitle(meta.title);

  const chatCollect = config.orderModes.chat.collect;
  // the owner needs to know who paid: name + phone are always asked here; address / note follow the store's chat rules
  const collect = { name: "required", phone: "required", address: chatCollect.address === "off" ? "optional" : chatCollect.address, note: chatCollect.note };
  const [vals, setVals] = useState(emptyCustomer);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(null); // upi / link: payment started, waiting for "I have paid"
  const [done, setDone] = useState(null);
  const ref = useRef(newOrderRef());
  const lines = useMemo(() => normaliseLines(cart.lines), [cart.lines]);
  const m = (n) => money(n, currency);

  const finish = (info) => {
    setDone(info);
    api.clearCart().catch(() => {}).finally(() => resetCart());
  };

  if (done) {
    return (
      <OrderSent
        title={done.paid ? "Payment received" : "Thank you"}
        message={done.paid ? `${store} will confirm your order shortly.` : `${store} will confirm your payment with your order reference. Keep it handy.`}
        orderRef={done.ref}
        hash={hashOf(done.link)}
      />
    );
  }
  if (cartLoaded && cart.lines.length === 0 && !pending) {
    return <Container size="narrow" className="py-16"><EmptyState icon={ShoppingBag} title="Your cart is empty" description="Add something to your cart to pay." actionLabel="Continue shopping" onAction={() => navigate("/shop")} /></Container>;
  }

  const start = async () => {
    const errs = validateCustomer(vals, collect);
    setErrors(errs);
    setError("");
    if (Object.keys(errs).length || !lines.length || busy) return;
    const customer = cleanCustomer(vals, collect);
    const r = ref.current;
    const link = orderLink(window.location.origin, { ref: r, store, lines, total: cart.total, currency, customer, ts: Date.now() });
    const items = lines.map((l) => ({ ...(l.productId ? { productId: l.productId } : { handle: l.handle }), ...(l.variantId ? { variantId: l.variantId } : {}), qty: l.qty }));
    const cust = Object.fromEntries(Object.entries(customer).filter(([, v]) => v));
    const record = (channel) => api.recordChatOrder({ ref: r, items, customer: cust, channel, total: cart.total }); // non-blocking

    if (provider === "upi") {
      const url = upiUrl({ upiId: own.upiId, name: store, amount: cart.total, ref: r });
      record("upi");
      setPending({ ref: r, link, url, kind: "upi", mobile: isMobileDevice() });
      if (isMobileDevice()) window.location.assign(url);
      return;
    }
    if (provider === "link") {
      const url = linkWithRef(own.paymentLink, r);
      if (!url) { setError("This store's payment link isn't valid. Please contact the store."); return; }
      record("link");
      openOrNavigate(url);
      setPending({ ref: r, link, url, kind: "link", attached: url !== own.paymentLink.trim() });
      return;
    }

    // razorpay / stripe: the platform server creates the gateway order with the owner's own keys (secrets never reach this browser)
    setBusy(true);
    try {
      const res = await api.ownPayment({ ref: r, provider, items, customer: cust, total: cart.total, successUrl: `${window.location.origin}/o#${hashOf(link)}`, cancelUrl: `${window.location.origin}/checkout` });
      if (provider === "stripe") {
        const url = String(res?.url || res?.checkoutUrl || res?.sessionUrl || "");
        if (!/^https:\/\//i.test(url)) throw new Error("no_url");
        window.location.assign(url);
        return;
      }
      const orderId = res?.razorpayOrderId || res?.gatewayOrderId || res?.providerOrderId || res?.orderId;
      if (!orderId) throw new Error("no_order");
      const Razorpay = await loadRazorpay();
      const rz = new Razorpay({
        key: own.publishableKey,
        amount: Number(res.amount) > 0 ? Number(res.amount) : Math.round(cart.total * 100),
        currency: res.currency || currency || "INR",
        name: store,
        description: `Order ${r}`,
        order_id: orderId,
        prefill: { name: customer.name, contact: customer.phone },
        notes: { ref: r },
        theme: { color: getComputedStyle(document.documentElement).getPropertyValue("--ls-accent").trim() || "#111111" },
        handler: async (proof) => {
          // paid only once the server has checked Razorpay's signature; if that check can't be reached, the owner's webhook still confirms it
          try {
            await api.ownPaymentVerify({ ref: r, razorpay_order_id: proof?.razorpay_order_id, razorpay_payment_id: proof?.razorpay_payment_id, razorpay_signature: proof?.razorpay_signature });
            setBusy(false); finish({ ref: r, link, paid: true });
          } catch (e) {
            setBusy(false);
            if (e?.status === 400) setError(e.message || "We couldn't confirm this payment. Please contact the store with your payment id.");
            else finish({ ref: r, link, paid: false });
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rz.on?.("payment.failed", () => { setBusy(false); setError("The payment didn't go through. You can try again."); });
      rz.open();
    } catch (e) {
      setBusy(false);
      setError(e?.status === 404 || e?.status === 501 || e?.status === 409
        ? `Online payment isn't available for ${store} right now. Please contact the store.`
        : e?.message === "razorpay" ? "We couldn't load the payment window. Check your connection and try again."
        : e?.status || e?.code ? (e.message || "We couldn't start the payment. Please try again.")
        : "We couldn't start the payment. Please try again.");
    }
  };

  return (
    <Container size="narrow" className="py-6 sm:py-10">
      <h1 className="text-[28px] font-extrabold leading-9 tracking-[-0.02em] sm:text-[36px]">{meta.title}</h1>
      <p className="mt-2 max-w-xl text-body text-ink-muted">Add your details and pay {store} directly. No account needed.</p>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_400px] lg:gap-12">
        <div className="space-y-5">
          {pending ? (
            <section aria-label="Complete your payment" className="space-y-4 rounded-card border border-ink p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-title"><Bank size={22} aria-hidden="true" /> {pending.kind === "upi" ? "Complete the UPI payment" : "Complete the payment"}</h2>
              {pending.kind === "upi" ? (
                <>
                  <p className="text-body text-ink-muted">{pending.mobile ? "Your UPI app should have opened. If it did not, open it yourself and pay with the details below." : "On your phone, open any UPI app, choose Pay to UPI ID and enter the details below."}</p>
                  <CopyRow label="UPI ID" value={own.upiId} />
                  <CopyRow label="Amount" value={Number(cart.total).toFixed(2)} />
                  <CopyRow label="Reference (put it in the remark)" value={pending.ref} />
                  {pending.mobile && <Button variant="secondary" size="lg" fullWidth icon={DeviceMobile} onClick={() => window.location.assign(pending.url)}>Open UPI app again</Button>}
                </>
              ) : (
                <>
                  <p className="text-body text-ink-muted">The payment page opened in a new tab. {pending.attached ? "" : "If it asks for a note or reference, use the one below."}</p>
                  <CopyRow label="Order reference" value={pending.ref} />
                  <Button variant="secondary" size="lg" fullWidth icon={LinkIcon} onClick={() => openOrNavigate(pending.url)}>Open payment page again</Button>
                </>
              )}
              <Button size="lg" fullWidth onClick={() => finish({ ref: pending.ref, link: pending.link, paid: false })}>I have paid</Button>
              <p className="text-caption text-ink-muted">Only press this after you have paid. {store} checks the payment and confirms your order.</p>
            </section>
          ) : (
            <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); start(); }}>
              <CustomerForm values={vals} onChange={setVals} collect={collect} errors={errors} />
              {error && <p role="alert" className="flex items-start gap-2 rounded-tile bg-danger/10 p-3 text-body text-danger"><WarningCircle size={20} className="mt-0.5 shrink-0" aria-hidden="true" />{error}</p>}
              <Button type="submit" size="lg" fullWidth icon={meta.icon} loading={busy}>{meta.cta} · {m(cart.total)}</Button>
            </form>
          )}
          <p className="flex items-start gap-2 rounded-tile bg-tile p-3 text-caption text-ink-muted"><ShieldCheck size={18} className="mt-px shrink-0 text-ink" aria-hidden="true" /> Payment is handled by {store}, not by looq. looq never sees or stores your payment details.</p>
        </div>

        <aside aria-label="Order summary" className="h-fit rounded-card border border-border bg-surface p-5 lg:sticky lg:top-24">
          <h2 className="mb-4 text-title">Your order</h2>
          <Summary deliveryFee={cart.shipping} total={cart.total} currency={currency} />
        </aside>
      </div>
    </Container>
  );
}
