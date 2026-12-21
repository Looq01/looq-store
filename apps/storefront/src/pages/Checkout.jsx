import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretDown, Check, CreditCard, HandCoins, Lightning, LockSimple, ShoppingBag, Truck, WarningCircle } from "@phosphor-icons/react";
import { Button, EmptyState, Input, Radio, RadioGroup, Skeleton } from "@looq-store/shared/ui";
import { validateAddress } from "@looq-store/shared";
import { api } from "../lib/api";
import { newKey } from "../lib/format";
import StoreImg from "../components/StoreImg";
import { useStore } from "../store/StoreProvider";
import { useAuth } from "../auth/AuthProvider";
import usePageTitle from "../hooks/usePageTitle";
import Container from "../components/Container";
import CheckoutBanner from "../components/CheckoutBanner";

/** Guest-first store: only checkout asks for an account. `VITE_CHECKOUT_LOGIN=optional` keeps guest checkout open. */
const REQUIRE_LOGIN = import.meta.env.VITE_CHECKOUT_LOGIN !== "optional";
const DRAFT_KEY = "looq.checkout.draft.v1";
/** Contact + address + chosen step survive the trip to /login and back. Card details are never stored. */
const readDraft = () => { try { const d = JSON.parse(window.sessionStorage.getItem(DRAFT_KEY) || "null"); return d && typeof d === "object" ? d : null; } catch { return null; } };
const writeDraft = (d) => { try { if (d) window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d)); else window.sessionStorage.removeItem(DRAFT_KEY); } catch { /* private mode */ } };
const STEPS = ["Contact", "Address", "Delivery", "Payment", "Review"];
const CONTACT_FIELDS = ["phone", "email"];
const ADDRESS_FIELDS = ["fullName", "line1", "city", "state", "pincode"];

const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k]).map((k) => [k, o[k]]));
const digits = (s) => String(s || "").replace(/\D/g, "");
const fmtCard = (s) => digits(s).slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
const fmtExpiry = (s) => {
  const d = digits(s).slice(0, 4);
  return d.length >= 3 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

function validateCard(c) {
  const e = {};
  if (digits(c.number).length !== 16) e.number = "Enter a 16-digit card number";
  if (c.name.trim().length < 2) e.name = "Enter the name on the card";
  const m = /^(\d{2})\/(\d{2})$/.exec(c.expiry);
  if (!m || +m[1] < 1 || +m[1] > 12) e.expiry = "Use MM/YY";
  else {
    const now = new Date();
    const exp = new Date(2000 + +m[2], +m[1], 1); // first day after expiry month
    if (exp <= now) e.expiry = "This card has expired";
  }
  if (!/^\d{3,4}$/.test(c.cvc)) e.cvc = "3 or 4 digits";
  return e;
}

function Step({ index, title, active, done, summary, onEdit, children }) {
  const reduced = useReducedMotion();
  return (
    <section aria-labelledby={`step-${index}`} className={`rounded-card border bg-surface transition-colors ${active ? "border-ink" : "border-border"}`}>
      <div className="flex items-center gap-3 p-4 sm:p-5">
        <span aria-hidden="true" className={`grid h-7 w-7 shrink-0 place-items-center rounded-pill text-label font-semibold ${done ? "bg-ink text-bg" : active ? "bg-accent text-accent-ink" : "bg-tile text-ink-muted"}`}>
          {done ? <Check size={14} weight="bold" /> : index + 1}
        </span>
        <h2 id={`step-${index}`} className="text-title">{title}</h2>
        {done && !active && (
          <button type="button" onClick={onEdit} className="ml-auto rounded-pill px-3 py-1 text-label font-semibold text-ink underline underline-offset-2 hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">Edit<span className="sr-only"> {title}</span></button>
        )}
      </div>
      {done && !active && summary && <div className="-mt-1 px-4 pb-4 pl-[3.75rem] text-body text-ink-muted sm:px-5 sm:pb-5 sm:pl-[3.75rem]">{summary}</div>}
      <AnimatePresence initial={false}>
        {active && (
          <motion.div initial={reduced ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduced ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <div className="px-4 pb-5 sm:px-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function OptionCard({ checked, children, ...rest }) {
  return <div className={`rounded-tile border p-4 transition-colors ${checked ? "border-ink bg-tile" : "border-border"}`} {...rest}>{children}</div>;
}

function Summary({ deliveryFee, total, currency }) {
  const { cart, money } = useStore();
  return (
    <div className="space-y-4">
      <ul className="max-h-72 space-y-3 overflow-y-auto pr-1">
        {cart.lines.map((l) => (
          <li key={l.variantId} className="flex items-center gap-3">
            <span className="relative block w-14 shrink-0">
              <StoreImg src={l.image} alt="" ratio="3/4" maxWidth={64} sizes="64px" className="rounded-tile" />
              <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-pill bg-ink px-1 text-[11px] font-semibold text-bg" aria-label={`Quantity ${l.qty}`}>{l.qty}</span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-label font-medium text-ink">{l.title}</p>
              {l.variantLabel && <p className="truncate text-caption text-ink-muted">{l.variantLabel}</p>}
            </div>
            <p className="text-label font-semibold tabular-nums">{money(l.lineTotal, currency)}</p>
          </li>
        ))}
      </ul>
      <dl className="space-y-2 border-t border-border pt-4 text-body">
        <div className="flex justify-between"><dt className="text-ink-muted">Subtotal</dt><dd className="tabular-nums">{money(cart.subtotal, currency)}</dd></div>
        <div className="flex justify-between"><dt className="text-ink-muted">Shipping</dt><dd className="tabular-nums">{deliveryFee === 0 ? "Free" : money(deliveryFee, currency)}</dd></div>
        <div className="flex justify-between border-t border-border pt-3 text-[17px] font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(total, currency)}</dd></div>
      </dl>
    </div>
  );
}

function LoginGate({ currency, total }) {
  const { money } = useStore();
  const next = encodeURIComponent("/checkout");
  return (
    <Container size="narrow" className="py-8 sm:py-14">
      <div className="mx-auto max-w-md">
        <h1 className="text-[28px] font-extrabold leading-9 tracking-[-0.02em] sm:text-[34px]">Log in to check out</h1>
        <p className="mt-2 text-body text-ink-muted">Your bag is saved. Browsing, your bag and your wishlist never need an account; we only ask you to sign in to pay, so your order and payment stay protected.</p>
        <div className="mt-6 space-y-3 rounded-card border border-border bg-surface p-5">
          <p className="flex justify-between text-body"><span className="text-ink-muted">Bag total</span><span className="font-semibold tabular-nums">{money(total, currency)}</span></p>
          <Link to={`/login?next=${next}`}><Button size="lg" fullWidth>Log in</Button></Link>
          <Link to={`/signup?next=${next}`}><Button size="lg" fullWidth variant="secondary">Create an account</Button></Link>
          <p className="text-center text-caption text-ink-muted">You'll come straight back here, to the same step.</p>
        </div>
        <Link to="/cart" className="mt-5 inline-block text-label font-semibold text-ink underline underline-offset-4 hover:text-accent">← Back to bag</Link>
      </div>
    </Container>
  );
}

export default function Checkout() {
  usePageTitle("Checkout");
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { cart, cartLoaded, source, money, resetCart, refreshCart, caps } = useStore();
  const { user, enabled: authEnabled, loading: authLoading } = useAuth();
  const currency = cart.currency || source.currency;
  const emailRequired = !!caps?.emailRequired;
  const manualPay = !!caps?.localOrders; // Medusa's manual provider: "pay later" rather than cash-on-delivery

  const draft = useRef(readDraft()).current;
  const [step, setStep] = useState(() => (Number.isInteger(draft?.step) && draft.step >= 0 && draft.step <= 4 ? draft.step : 0));
  const [contact, setContact] = useState(() => ({ phone: "", email: "", ...(draft?.contact || {}) }));
  const [addr, setAddr] = useState(() => ({ fullName: "", line1: "", line2: "", city: "", state: "", pincode: "", country: "India", ...(draft?.addr || {}) }));
  const [delivery, setDelivery] = useState(draft?.delivery || "standard");
  const [opts, setOpts] = useState(null); // delivery options: null = loading
  const [optsError, setOptsError] = useState("");
  const [optsTry, setOptsTry] = useState(0);
  const methods = useMemo(() => source.paymentMethods.filter((m) => m === "cod" || m === "mock"), [source.paymentMethods]);
  const [method, setMethod] = useState(null);
  const payment = method && methods.includes(method) ? method : methods[0] || null;
  const [card, setCard] = useState({ number: "", name: "", expiry: "", cvc: "" });
  const [touched, setTouched] = useState({});
  const [tried, setTried] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [error, setError] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const key = useRef(newKey());

  // keep the shopper's progress for the login round-trip (never card details)
  useEffect(() => {
    if (placed) return;
    writeDraft({ step, contact, addr, delivery });
  }, [step, contact, addr, delivery, placed]);

  // prefill from the account (only empty fields)
  useEffect(() => {
    if (!user) return;
    setContact((c) => ({ ...c, phone: c.phone || user.phone || "", email: c.email || user.email || "" }));
    setAddr((a) => ({ ...a, fullName: a.fullName || user.name || "" }));
  }, [user]);

  // delivery choices (fixed speeds for our server, the store's shipping options for Medusa)
  useEffect(() => {
    if (step < 2) return undefined;
    let live = true;
    setOpts(null);
    setOptsError("");
    api.deliveryOptions({ cart, address: { ...addr, phone: contact.phone, email: contact.email }, email: contact.email })
      .then((o) => { if (!live) return; setOpts(o); setDelivery((d) => (o.some((x) => x.id === d) ? d : o[0]?.id || "")); })
      .catch((e) => { if (live) { setOpts([]); setOptsError(e?.message || "We couldn't load delivery options."); } });
    return () => { live = false; };
  }, [step >= 2, cart.id, cart.itemCount, cart.shipping, optsTry]); // eslint-disable-line react-hooks/exhaustive-deps

  const errors = useMemo(() => {
    const e = validateAddress({ ...addr, phone: contact.phone, email: contact.email });
    if (emailRequired && !contact.email.trim()) e.email = "Enter your email for the order confirmation";
    return e;
  }, [addr, contact, emailRequired]);
  const cardErrors = useMemo(() => validateCard(card), [card]);
  const contactErrs = pick(errors, CONTACT_FIELDS);
  const addrErrs = pick(errors, ADDRESS_FIELDS);

  const chosen = opts?.find((o) => o.id === delivery) || null;
  const deliveryFee = chosen ? chosen.price : cart.shipping;
  const total = Math.round((cart.subtotal + deliveryFee) * 100) / 100;

  const show = (name, stepIdx, errs) => (touched[name] || tried[stepIdx]) ? (errs[name] || serverErrors[name]) : serverErrors[name];
  const bind = (obj, set, name, stepIdx, errs, clean = (v) => v) => ({
    name,
    value: obj[name],
    error: show(name, stepIdx, errs),
    onChange: (e) => { set((o) => ({ ...o, [name]: clean(e.target.value) })); if (serverErrors[name]) setServerErrors((s) => ({ ...s, [name]: undefined })); },
    onBlur: () => setTouched((t) => ({ ...t, [name]: true })),
  });

  if (authLoading && REQUIRE_LOGIN) {
    return <Container size="narrow" className="py-10"><div className="mx-auto max-w-md space-y-3" role="status" aria-label="Loading"><Skeleton className="h-9 w-64" rounded="rounded-pill" /><Skeleton className="h-48 w-full" rounded="rounded-card" /></div></Container>;
  }
  const needLogin = REQUIRE_LOGIN && authEnabled && !user && !placed;

  if (cartLoaded && cart.lines.length === 0 && !placing && !placed) {
    return <Container size="narrow" className="py-16"><EmptyState icon={ShoppingBag} title="Your cart is empty" description="Add something to your cart to check out." actionLabel="Continue shopping" onAction={() => navigate("/shop")} /></Container>;
  }

  if (needLogin) return <LoginGate currency={currency} total={cart.total} />;

  const next = (from, ok) => {
    setTried((t) => ({ ...t, [from]: true }));
    if (ok) { setError(null); setStep(from + 1); }
  };

  const placeOrder = async () => {
    if (!source.checkoutEnabled || placing) return;
    if (Object.keys(contactErrs).length) { setTried((t) => ({ ...t, 0: true })); setStep(0); return; }
    if (Object.keys(addrErrs).length) { setTried((t) => ({ ...t, 1: true })); setStep(1); return; }
    if (!payment) { setStep(3); setError({ message: "No payment method is available right now." }); return; }
    if (payment === "mock" && Object.keys(cardErrors).length) { setTried((t) => ({ ...t, 3: true })); setStep(3); return; }
    setPlacing(true);
    setError(null);
    const body = {
      address: {
        fullName: addr.fullName.trim(), phone: contact.phone.trim(), line1: addr.line1.trim(), city: addr.city.trim(), state: addr.state.trim(), pincode: addr.pincode.trim(), country: addr.country.trim() || "India",
        ...(contact.email.trim() ? { email: contact.email.trim() } : {}),
        ...(addr.line2.trim() ? { line2: addr.line2.trim() } : {}),
      },
      delivery,
      paymentMethod: payment,
      ...(payment === "mock" ? { card: { number: digits(card.number), name: card.name.trim(), expiry: card.expiry, cvc: card.cvc } } : {}),
    };
    try {
      const res = await api.checkout(body, key.current);
      setPlaced(true);
      writeDraft(null);
      resetCart();
      navigate(`/order/${encodeURIComponent(res.order.id)}/confirmed`, { replace: true, state: { order: res.order } });
    } catch (e) {
      if (!e.isNetwork) key.current = newKey(); // definitive answer: next attempt is a fresh order (network errors keep the key so a retry is idempotent)
      if (e.status === 401 || e.status === 403) {
        setError({ message: "Please log in again to place your order." });
        navigate(`/login?next=${encodeURIComponent("/checkout")}`);
        return;
      }
      if (e.status === 422 && e.details && typeof e.details === "object") {
        setServerErrors(e.details);
        const f = Object.keys(e.details);
        setStep(f.some((k) => CONTACT_FIELDS.includes(k)) && !f.some((k) => ADDRESS_FIELDS.includes(k)) ? 0 : 1);
        setError({ message: e.message || "Please check the highlighted fields." });
      } else if (e.status === 402) {
        setStep(3);
        setError({ message: e.message || "Your payment was declined. Try a different card or choose cash on delivery." });
      } else {
        if (e.status === 409) refreshCart();
        setError({ message: e.message || "We couldn't place your order. Please try again." });
      }
    } finally {
      setPlacing(false);
    }
  };

  const addrSummary = [addr.fullName, addr.line1, addr.line2, `${addr.city}, ${addr.state} ${addr.pincode}`].filter(Boolean).join(" · ");
  const orderBlocked = !source.checkoutEnabled;

  return (
    <Container size="narrow" className="py-6 sm:py-10">
      <h1 className="text-[28px] font-extrabold leading-9 tracking-[-0.02em] sm:text-[36px]">Checkout</h1>
      <CheckoutBanner className="mt-4" />

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_400px] lg:gap-12">
        <div className="space-y-3 sm:space-y-4">
          <div className="lg:hidden">
            <button type="button" aria-expanded={summaryOpen} onClick={() => setSummaryOpen((o) => !o)} className="flex w-full items-center justify-between rounded-card border border-border bg-tile px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
              <span className="flex items-center gap-2 text-label font-semibold"><ShoppingBag size={18} aria-hidden="true" /> {summaryOpen ? "Hide" : "Show"} order summary <CaretDown size={14} aria-hidden="true" className={`transition-transform ${summaryOpen ? "rotate-180" : ""}`} /></span>
              <span className="text-body font-semibold">{money(total, currency)}</span>
            </button>
            <AnimatePresence initial={false}>
              {summaryOpen && (
                <motion.div initial={reduced ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="rounded-b-card border border-t-0 border-border p-4"><Summary deliveryFee={deliveryFee} total={total} currency={currency} /></div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <p className="sr-only" aria-live="polite">Step {step + 1} of {STEPS.length}: {STEPS[step]}</p>

          <Step index={0} title="Contact" active={step === 0} done={step > 0} onEdit={() => setStep(0)} summary={`${contact.phone}${contact.email ? ` · ${contact.email}` : ""}`}>
            <form noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); next(0, Object.keys(contactErrs).length === 0); }}>
              <Input label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" {...bind(contact, setContact, "phone", 0, errors)} />
              <Input label={emailRequired ? "Email" : "Email (optional)"} type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" hint="For your order confirmation" {...bind(contact, setContact, "email", 0, errors)} />
              <div className="sm:col-span-2"><Button type="submit" size="lg">Continue</Button></div>
            </form>
          </Step>

          <Step index={1} title="Shipping address" active={step === 1} done={step > 1} onEdit={() => setStep(1)} summary={addrSummary}>
            <form noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); next(1, Object.keys(addrErrs).length === 0); }}>
              <Input className="sm:col-span-2" label="Full name" autoComplete="name" {...bind(addr, setAddr, "fullName", 1, errors)} />
              <Input className="sm:col-span-2" label="Address" autoComplete="address-line1" placeholder="House no., street, area" {...bind(addr, setAddr, "line1", 1, errors)} />
              <Input className="sm:col-span-2" label="Apartment, landmark (optional)" autoComplete="address-line2" {...bind(addr, setAddr, "line2", 1, errors)} />
              <Input label="City" autoComplete="address-level2" {...bind(addr, setAddr, "city", 1, errors)} />
              <Input label="State" autoComplete="address-level1" {...bind(addr, setAddr, "state", 1, errors)} />
              <Input label="PIN code" inputMode="numeric" autoComplete="postal-code" maxLength={6} {...bind(addr, setAddr, "pincode", 1, errors, digits)} />
              <Input label="Country" autoComplete="country-name" {...bind(addr, setAddr, "country", 1, errors)} />
              <div className="sm:col-span-2"><Button type="submit" size="lg">Continue</Button></div>
            </form>
          </Step>

          <Step index={2} title="Delivery" active={step === 2} done={step > 2} onEdit={() => setStep(2)} summary={chosen?.label || "Delivery"}>
            {opts === null ? (
              <div className="space-y-3" role="status" aria-label="Loading delivery options"><Skeleton className="h-16 w-full" rounded="rounded-tile" /><Skeleton className="h-16 w-full" rounded="rounded-tile" /></div>
            ) : opts.length === 0 ? (
              <div role="alert" className="rounded-tile bg-tile p-4 text-body text-ink-muted">
                {optsError || "No delivery options are available for this address."}{" "}
                <button type="button" onClick={() => setOptsTry((n) => n + 1)} className="font-semibold text-ink underline">Try again</button> or <button type="button" onClick={() => setStep(1)} className="font-semibold text-ink underline">change the address</button>.
              </div>
            ) : (
              <RadioGroup value={delivery} onChange={setDelivery} label="Delivery method" className="!gap-3">
                {opts.map((o) => (
                  <OptionCard key={o.id} checked={delivery === o.id}>
                    <div className="flex items-start justify-between gap-3">
                      <Radio value={o.id} label={<span className="inline-flex items-center gap-1.5">{o.label} {o.express && <Lightning size={14} weight="fill" className="text-accent" aria-hidden="true" />}</span>} description={o.description || undefined} />
                      <span className="text-body font-semibold">{o.price === 0 ? "Free" : money(o.price, currency)}</span>
                    </div>
                  </OptionCard>
                ))}
              </RadioGroup>
            )}
            <Button size="lg" className="mt-5" disabled={!chosen} onClick={() => next(2, !!chosen)}>Continue</Button>
          </Step>

          <Step index={3} title="Payment" active={step === 3} done={step > 3} onEdit={() => setStep(3)} summary={payment === "cod" ? (manualPay ? "Pay later" : "Cash on delivery") : payment === "mock" ? `Card ending ${digits(card.number).slice(-4)}` : ""}>
            {methods.length === 0 ? (
              <p className="rounded-tile bg-tile p-4 text-body text-ink-muted">No payment method is available right now. Please contact the store.</p>
            ) : (
              <form noValidate onSubmit={(e) => { e.preventDefault(); next(3, payment !== "mock" || Object.keys(cardErrors).length === 0); }}>
                <RadioGroup value={payment} onChange={setMethod} label="Payment method" className="!gap-3">
                  {methods.includes("cod") && (
                    <OptionCard checked={payment === "cod"}>
                      <div className="flex items-start gap-3"><Radio value="cod" label={manualPay ? "Pay later" : "Cash on delivery"} description={manualPay ? "The store confirms payment details after you order" : "Pay in cash when your order arrives"} /><HandCoins size={22} className="ml-auto shrink-0 text-ink-muted" aria-hidden="true" /></div>
                    </OptionCard>
                  )}
                  {methods.includes("mock") && (
                    <OptionCard checked={payment === "mock"}>
                      <div className="flex items-start gap-3"><Radio value="mock" label="Credit / debit card" description="Test mode — no real charge" /><CreditCard size={22} className="ml-auto shrink-0 text-ink-muted" aria-hidden="true" /></div>
                    </OptionCard>
                  )}
                </RadioGroup>
                {payment === "mock" && (
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Input className="sm:col-span-2" label="Card number" inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" hint="Test mode: any 16-digit number works. 4000 0000 0000 0002 is declined." {...bind(card, setCard, "number", 3, cardErrors, fmtCard)} />
                    <Input className="sm:col-span-2" label="Name on card" autoComplete="cc-name" {...bind(card, setCard, "name", 3, cardErrors)} />
                    <Input label="Expiry" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" maxLength={5} {...bind(card, setCard, "expiry", 3, cardErrors, fmtExpiry)} />
                    <Input label="CVC" inputMode="numeric" autoComplete="cc-csc" placeholder="123" maxLength={4} type="password" {...bind(card, setCard, "cvc", 3, cardErrors, (v) => digits(v).slice(0, 4))} />
                  </div>
                )}
                <Button type="submit" size="lg" className="mt-5">Continue</Button>
              </form>
            )}
          </Step>

          <Step index={4} title="Review & place order" active={step === 4} done={false}>
            <dl className="divide-y divide-border rounded-tile border border-border text-body">
              {[["Contact", `${contact.phone}${contact.email ? ` · ${contact.email}` : ""}`, 0], ["Ship to", addrSummary, 1], ["Delivery", chosen?.label || "—", 2], ["Payment", payment === "cod" ? (manualPay ? "Pay later" : "Cash on delivery") : `Card ending ${digits(card.number).slice(-4)}`, 3]].map(([k, v, s]) => (
                <div key={k} className="flex items-start gap-3 px-4 py-3">
                  <dt className="w-20 shrink-0 text-ink-muted">{k}</dt>
                  <dd className="min-w-0 flex-1 break-words text-ink">{v}</dd>
                  <button type="button" onClick={() => setStep(s)} className="text-label font-semibold underline underline-offset-2">Edit</button>
                </div>
              ))}
            </dl>
            {error && step === 4 && (
              <p role="alert" className="mt-4 flex items-start gap-2 rounded-tile bg-danger/10 p-3 text-body text-danger"><WarningCircle size={20} className="mt-0.5 shrink-0" aria-hidden="true" />{error.message}</p>
            )}
            <Button size="lg" fullWidth className="mt-5" icon={LockSimple} loading={placing} disabled={orderBlocked} disabledReason={source.checkoutDisabledReason} onClick={placeOrder}>
              Place order · {money(total, currency)}
            </Button>
            <p className="mt-3 text-center text-caption text-ink-muted">By placing your order you agree to our <Link to="/p/terms" className="underline">Terms</Link> and <Link to="/p/returns" className="underline">Returns policy</Link>.</p>
          </Step>

          {error && step !== 4 && (
            <p role="alert" className="flex items-start gap-2 rounded-tile bg-danger/10 p-3 text-body text-danger"><WarningCircle size={20} className="mt-0.5 shrink-0" aria-hidden="true" />{error.message}</p>
          )}
        </div>

        <aside aria-label="Order summary" className="hidden h-fit rounded-card border border-border bg-surface p-5 lg:sticky lg:top-24 lg:block">
          <h2 className="mb-4 text-title">Order summary</h2>
          <Summary deliveryFee={deliveryFee} total={total} currency={currency} />
          <p className="mt-4 flex items-center gap-2 text-caption text-ink-muted"><Truck size={16} aria-hidden="true" /> {chosen?.label || "Delivery"}</p>
        </aside>
      </div>
    </Container>
  );
}
