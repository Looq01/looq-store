import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { EnvelopeSimple, MagnifyingGlass, Plus, X } from "@phosphor-icons/react";
import { SUPPORT_EMAIL } from "./lib";
import { Container, CtaButton, Reveal, SectionHead, ease } from "./ui";

const pop = { type: "spring", stiffness: 420, damping: 22 };

export const FAQ_CATEGORIES = [
  { key: "start", label: "Getting started" },
  { key: "orders", label: "Orders & payments" },
  { key: "ai", label: "AI" },
  { key: "hosting", label: "Hosting & pricing" },
  { key: "oss", label: "Open source" },
];

export const FAQ = [
  { cat: "start", q: "How do I sign up?", a: "Tap Start free, choose your store name and a shop address, then add your name, email and a password. You get yourname.looqstore.com for your shop and yourname-admin.looqstore.com for the admin, ready in a minute. Then connect your Google Sheet from the admin." },
  { cat: "start", q: "Does looq change my sheet?", a: "Your product tabs are only read, never edited. Orders can be saved to a separate Orders tab so you see everything in one place." },
  { cat: "start", q: "What if my columns are messy?", a: "looq maps your columns for you and asks you to confirm anything it isn't sure about. If you rename or remove a column later, it flags it instead of breaking your shop." },
  { cat: "start", q: "I already run Medusa. Can I use it?", a: "Yes. Point looq store at your Medusa backend and you get the storefront, the AI assistant and the order modes on top of it." },
  { cat: "orders", q: "Do I need a payment gateway?", a: "No. By default Buy now sends the order with the product, its link and the address to your WhatsApp or Telegram, and you agree on payment there. You can add your own UPI QR, or connect your own Stripe or Razorpay keys for full checkout." },
  { cat: "orders", q: "Do you take a cut of my orders?", a: "Never. Payments go straight from your customer to you, and there is no fee per order." },
  { cat: "ai", q: "Does the AI need an API key?", a: "No. A built-in demo engine works out of the box. Add your own model key when you want full answers. It only shows real products from your catalogue and can never complete a payment." },
  { cat: "ai", q: "Is my data safe?", a: "Your products stay in your own Google Sheet, passwords are stored hashed, and we never sell data or use it to train AI models. Read the details in our Privacy policy at looqstore.com/privacy." },
  { cat: "hosting", q: "Can I use my own domain?", a: "On the hosted version every store gets a looq subdomain, like yourname.looqstore.com. To use your own domain, self-host looq store (it's open source) and point your domain at it." },
  { cat: "hosting", q: "Why ₹219, and what if I sell a lot?", a: "The price covers hosting, HTTPS and the AI assistant with room to spare, so it stays flat. We never take a cut of your orders. If your shop needs more than 1,000 AI replies a month, or you run several shops, write to us and we'll sort it out." },
  { cat: "hosting", q: "Can I cancel?", a: "Yes, any time. There's no contract and no cancellation fee. Your products live in your own sheet, so you keep everything." },
  { cat: "oss", q: "What does AGPL-3.0 mean for me?", a: "You can use, change and self-host it for free. If you offer a modified version to others over a network, you share those changes under the same licence." },
  { cat: "oss", q: "Can I self-host it?", a: "Yes. The storefront, the admin and the server are all open source. Follow the setup guide on GitHub, put it on your own domain, and you pay us nothing." },
];

/** List swap: the old set fades up and out, then the new set staggers in. */
const LIST = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05, delayChildren: 0.02 } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.16, ease } },
};
const ROW = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.38, ease } },
};

/** Animates its own height to its content, so the card below glides instead of jumping. */
function AutoHeight({ children }) {
  const inner = useRef(null);
  const [h, setH] = useState("auto");
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <motion.div animate={{ height: h }} transition={{ duration: 0.4, ease }} style={{ overflow: "hidden" }}>
      <div ref={inner}>{children}</div>
    </motion.div>
  );
}

function Row({ item, id, open, onToggle, showCat }) {
  const reduced = useReducedMotion();
  const catLabel = FAQ_CATEGORIES.find((c) => c.key === item.cat)?.label;
  return (
    <motion.div variants={reduced ? undefined : ROW} className={`overflow-hidden rounded-card border bg-white transition-colors duration-300 ${open ? "border-ink" : "border-border hover:border-ink/40"}`}>
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          id={`${id}-btn`}
          className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink sm:px-5"
        >
          <span className="min-w-0">
            {showCat && <span className="mb-0.5 block text-caption font-medium text-accent">{catLabel}</span>}
            <span className="text-[15px] font-semibold leading-6 text-ink sm:text-[16px]">{item.q}</span>
          </span>
          <motion.span animate={{ rotate: open ? 45 : 0 }} transition={pop} className={`grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors ${open ? "bg-ink text-white" : "bg-tile text-ink"}`}>
            <Plus size={16} weight="bold" />
          </motion.span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={`${id}-panel`}
            role="region"
            aria-labelledby={`${id}-btn`}
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease }}
            className="overflow-hidden"
          >
            <p className="px-4 pb-5 text-[15px] leading-7 text-ink-muted sm:px-5">{item.a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function Faq() {
  const [cat, setCat] = useState(FAQ_CATEGORIES[0].key);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState("faq-start-0");
  const q = query.trim().toLowerCase();

  const items = useMemo(() => {
    const withIds = FAQ.map((f, i) => ({ ...f, id: `faq-${f.cat}-${FAQ.filter((x, j) => j < i && x.cat === f.cat).length}` }));
    if (q) return withIds.filter((f) => `${f.q} ${f.a}`.toLowerCase().includes(q));
    return withIds.filter((f) => f.cat === cat);
  }, [cat, q]);

  const pick = (k) => { setCat(k); setOpen(null); };

  return (
    <section id="faq" className="scroll-mt-24 bg-tile/50 py-20 sm:py-28">
      <Container className="grid gap-8 lg:grid-cols-[340px_1fr] lg:gap-16 xl:grid-cols-[380px_1fr]">
        <div className="min-w-0 lg:sticky lg:top-28 lg:self-start">
          <SectionHead eyebrow="FAQ" title="Questions, answered." sub="Sign-up, orders, the AI, pricing and open source." />
          <Reveal delay={0.1} className="mt-6">
            <label className="flex h-11 items-center gap-2 rounded-pill border border-border bg-white px-4 focus-within:border-ink">
              <MagnifyingGlass size={18} className="shrink-0 text-ink-muted" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setOpen(null); }}
                placeholder="Search questions"
                aria-label="Search questions"
                className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-muted [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-tile hover:text-ink"><X size={14} /></button>
              )}
            </label>
            <div role="tablist" aria-label="FAQ categories" className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
              {FAQ_CATEGORIES.map((c) => {
                const on = !q && c.key === cat;
                return (
                  <button
                    key={c.key}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => { setQuery(""); pick(c.key); }}
                    className={`relative shrink-0 rounded-pill px-4 py-2 text-left text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink lg:rounded-tile lg:py-2.5 ${on ? "text-white" : "text-ink-muted hover:bg-white hover:text-ink"}`}
                  >
                    {on && <motion.span layoutId="faq-tab" className="absolute inset-0 rounded-pill bg-ink lg:rounded-tile" transition={{ type: "spring", stiffness: 380, damping: 30 }} />}
                    <span className="relative whitespace-nowrap">{c.label}</span>
                  </button>
                );
              })}
            </div>
          </Reveal>
        </div>

        <div className="min-w-0">
          <AutoHeight>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={q ? "search" : cat} role="tabpanel" className="space-y-2.5 p-px" variants={LIST} initial="hidden" animate="show" exit="exit">
                {items.map((f) => (
                  <Row key={f.id} id={f.id} item={f} open={open === f.id} showCat={!!q} onToggle={() => setOpen(open === f.id ? null : f.id)} />
                ))}
                {items.length === 0 && (
                  <motion.p variants={ROW} className="rounded-card border border-dashed border-border bg-white p-6 text-center text-body text-ink-muted">
                    No answers for “{query}”. Try another word, or ask us below.
                  </motion.p>
                )}
              </motion.div>
            </AnimatePresence>
          </AutoHeight>
          <Reveal delay={0.1} className="mt-6 flex flex-col items-start justify-between gap-4 rounded-card bg-tile p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="flex items-start gap-3.5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-tile bg-white text-accent"><EnvelopeSimple size={22} aria-hidden="true" /></span>
              <div>
                <p className="text-title text-ink">Still have questions?</p>
                <p className="text-body text-ink-muted">Write to us and a human will reply, usually within a day.</p>
              </div>
            </div>
            <CtaButton href={`mailto:${SUPPORT_EMAIL}`} variant="ghost" className="shrink-0">Contact us</CtaButton>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
