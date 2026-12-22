import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import {
  ArrowRight, Check, Cloud, Code, CreditCard, Cube, FileCsv, GithubLogo, Globe, HardDrives, Lightning, Lock, MicrosoftExcelLogo, Minus,
  Pause, Play, Plus, QrCode, ShieldCheck, Sparkle, SpeakerHigh, SpeakerSlash, Storefront, Table, TelegramLogo, WhatsappLogo,
} from "@phosphor-icons/react";
import StoreFilm from "./StoreFilm";
import { AiChat, BrandPlayground, BrandVisual, ConnectVisual, DmFlood, MessySheet, OrderModes, SellVisual, Terminal } from "./demos";
import { GITHUB_SERVER_URL, GITHUB_URL, SIGNUP_URL } from "./lib";
import { Container, CtaButton, Eyebrow, Item, Parallax, Reveal, SectionHead, Stagger, WordsIn, ease, useOnScreen } from "./ui";

/* ---------- hero ---------- */

const SOURCES = ["Google Sheet", "Excel file", "CSV", "Medusa store"];

export function Hero() {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced) return undefined;
    const id = setInterval(() => setI((x) => (x + 1) % SOURCES.length), 2200);
    return () => clearInterval(id);
  }, [reduced]);
  return (
    <section className="relative overflow-hidden pb-16 pt-[120px] sm:pb-24 sm:pt-[140px]">
      <div className="pointer-events-none absolute -right-40 -top-40 h-[640px] w-[640px] rounded-full bg-accent/10 blur-[120px]" aria-hidden="true" />
      <Container className="relative grid items-center gap-12 lg:grid-cols-[0.82fr_1.18fr] lg:gap-14">
        <div className="min-w-0">
          <Reveal>
            <a href="#open-source" className="inline-flex items-center gap-2 rounded-pill border border-border bg-white px-3 py-1.5 text-label font-semibold text-ink hover:border-ink">
              <span className="rounded-pill bg-ink px-2 py-0.5 text-[11px] font-bold text-white">New</span> Open source under AGPL-3.0 <ArrowRight size={13} weight="bold" />
            </a>
          </Reveal>
          <Reveal delay={0.05}>
            <h1 className="mt-6 text-[44px] font-extrabold leading-[0.98] tracking-[-0.045em] text-ink sm:text-[64px] lg:text-[54px] xl:text-[68px]">
              Your
              <br />
              <span className="relative inline-grid align-bottom">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={SOURCES[i]} className="col-start-1 row-start-1 whitespace-nowrap text-accent" initial={{ y: "70%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-70%", opacity: 0 }} transition={{ duration: 0.5, ease }}>
                    {SOURCES[i]}
                  </motion.span>
                </AnimatePresence>
              </span>
              <br />is now your store.
            </h1>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="mt-6 max-w-[520px] text-[18px] leading-8 text-ink-muted sm:text-[20px]">
              A fast shop on <span className="font-semibold text-ink">yourname.looqstore.com</span> in minutes. Shoppers tap Buy now and the order lands in your WhatsApp. No code, no payment gateway needed.
            </p>
          </Reveal>
          <Reveal delay={0.18} className="mt-8 flex flex-wrap items-center gap-3">
            <CtaButton href={SIGNUP_URL} icon={ArrowRight}>Start free</CtaButton>
            <CtaButton href="#tour" variant="ghost" icon={Play}>Watch the tour</CtaButton>
          </Reveal>
          <Reveal delay={0.24}>
            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[14px] text-ink-muted">
              {["Your data stays in your sheet", "Orders on WhatsApp or Telegram", "Self-host on your own domain"].map((t) => (
                <li key={t} className="flex items-center gap-1.5"><Check size={15} weight="bold" className="text-success" />{t}</li>
              ))}
            </ul>
          </Reveal>
        </div>
        <Reveal delay={0.1} y={40} className="min-w-0"><StoreFilm /></Reveal>
      </Container>
    </section>
  );
}

/* ---------- works with ---------- */

const WORKS = [
  [Table, "Google Sheets"], [MicrosoftExcelLogo, "Excel"], [FileCsv, "CSV"], [Cube, "Medusa"], [WhatsappLogo, "WhatsApp"], [TelegramLogo, "Telegram"],
  [QrCode, "UPI"], [CreditCard, "Stripe"], [CreditCard, "Razorpay"], [Cloud, "Cloudflare Workers"], [HardDrives, "Node.js"], [Sparkle, "Any LLM"],
];
export function WorksWith() {
  const row = [...WORKS, ...WORKS];
  return (
    <section aria-label="Works with" className="border-y border-border bg-tile/60 py-6">
      <p className="sr-only">Works with {WORKS.map((w) => w[1]).join(", ")}</p>
      <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]" aria-hidden="true">
        <div className="flex w-max animate-marquee gap-3 motion-reduce:animate-none">
          {row.map(([I, l], k) => (
            <span key={k} className="flex items-center gap-2 whitespace-nowrap rounded-pill border border-border bg-white px-4 py-2 text-[14px] font-semibold text-ink"><I size={18} />{l}</span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- problem ---------- */

/** "Weeks" gets struck out and replaced by "An afternoon" once the card is on screen. */
function WeeksCard() {
  const ref = useRef(null);
  const on = useOnScreen(ref, "-25%");
  const reduced = useReducedMotion();
  const [done, setDone] = useState(false);
  useEffect(() => { if (!on || done) return undefined; const id = setTimeout(() => setDone(true), reduced ? 0 : 900); return () => clearTimeout(id); }, [on, done, reduced]);
  return (
    <div ref={ref} className="grid h-[300px] place-content-center gap-3 overflow-hidden rounded-card border border-border bg-white p-6 text-center">
      <div className="relative mx-auto h-[64px]">
        <p className={`relative text-[56px] font-extrabold leading-none tracking-[-0.04em] transition-colors duration-500 ${done ? "text-ink-muted/50" : "text-ink"}`}>
          Weeks
          <motion.span aria-hidden="true" className="absolute left-[-4%] top-1/2 h-[5px] w-[108%] origin-left rounded-full bg-accent" initial={{ scaleX: 0 }} animate={{ scaleX: on ? 1 : 0 }} transition={{ duration: 0.5, ease, delay: on ? 0.35 : 0 }} />
        </p>
      </div>
      <AnimatePresence>
        {done && (
          <motion.p initial={{ opacity: 0, y: 14, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 20 }} className="text-[26px] font-extrabold tracking-[-0.03em] text-accent">
            With looq: an afternoon
          </motion.p>
        )}
      </AnimatePresence>
      <p className="text-body text-ink-muted">to build a custom site, then monthly bills for plugins, hosting and a payment gateway you may not need.</p>
    </div>
  );
}

export function Problem() {
  return (
    <section className="py-20 sm:py-28">
      <Container>
        <SectionHead eyebrow="The problem" title="Selling in DMs works. Until it doesn't." sub="Questions pile up, the sheet goes stale, and a website feels like a project you never have time for." />
        <Stagger className="mt-12 grid gap-5 lg:grid-cols-3">
          <Item><DmFlood /><h3 className="mt-5 text-title">Orders lost in chats</h3><p className="mt-1 text-body text-ink-muted">Every “price pls” is a sale you answer by hand, and some never get answered.</p></Item>
          <Item><MessySheet /><h3 className="mt-5 text-title">Stock in a sheet nobody trusts</h3><p className="mt-1 text-body text-ink-muted">Three copies, missing prices, sizes in one cell. Shoppers can't see any of it.</p></Item>
          <Item>
            <WeeksCard />
            <h3 className="mt-5 text-title">A website costs too much</h3><p className="mt-1 text-body text-ink-muted">Small brands need a real shop, not a three-month build.</p>
          </Item>
        </Stagger>
      </Container>
    </section>
  );
}

/* ---------- how it works ---------- */

const STEPS = [
  { n: "01", title: "Connect your sheet", text: "Sign in with Google and pick your product sheet, or upload Excel or CSV. looq maps your columns, cleans prices and sizes, and never edits your product tabs.", V: ConnectVisual },
  { n: "02", title: "Make it yours", text: "Add your name, logo and colour, pick a home layout, and claim yourname.looqstore.com. HTTPS is on from the first minute.", V: BrandVisual },
  { n: "03", title: "Start taking orders", text: "Shoppers browse, ask the AI, tap Buy now and send the order to your WhatsApp or Telegram. Each order is saved back to your sheet.", V: SellVisual },
];
/** The dot on the progress rail: grey until the step's middle reaches the middle of the screen, then it fills and pops. */
function RailDot({ n }) {
  const ref = useRef(null);
  const on = useOnScreen(ref, "-48% 0px -48% 0px");
  const [seen, setSeen] = useState(false);
  useEffect(() => { if (on) setSeen(true); }, [on]);
  return (
    <span ref={ref} aria-hidden="true" className="absolute left-[-32px] top-3 z-10 -translate-x-1/2 lg:left-1/2 lg:top-1/2 lg:-translate-y-1/2">
      <motion.span animate={{ scale: seen ? 1 : 0.7, backgroundColor: seen ? "var(--ls-accent)" : "#ffffff" }} transition={{ type: "spring", stiffness: 380, damping: 18 }}
        className={`grid h-9 w-9 place-items-center rounded-full border-2 text-[12px] font-bold ${seen ? "border-transparent text-white" : "border-border text-ink-muted"}`}>
        {n}
      </motion.span>
    </span>
  );
}

export function HowItWorks() {
  const rail = useRef(null);
  const { scrollYProgress } = useScroll({ target: rail, offset: ["start 60%", "end 50%"] });
  return (
    <section id="how" className="scroll-mt-24 bg-tile/50 py-20 sm:py-28">
      <Container>
        <SectionHead align="center" eyebrow="How it works" title="Live in three steps" sub="Most stores go from sheet to first order in an afternoon." />
        <div ref={rail} className="relative mt-14 space-y-16 pl-12 sm:space-y-24 lg:pl-0">
          <span aria-hidden="true" className="absolute bottom-0 left-4 top-0 w-[2px] -translate-x-1/2 rounded-full bg-border lg:left-1/2" />
          <motion.span aria-hidden="true" style={{ scaleY: scrollYProgress }} className="absolute bottom-0 left-4 top-0 w-[2px] origin-top -translate-x-1/2 rounded-full bg-accent lg:left-1/2" />
          {STEPS.map((s, i) => (
            <div key={s.n} className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-24 [&>*]:min-w-0">
              <RailDot n={i + 1} />
              <div className={i % 2 ? "lg:order-2" : ""}>
                <Reveal y={20}><span className="text-[64px] font-extrabold leading-none tracking-[-0.05em] text-accent/20 sm:text-[88px]">{s.n}</span></Reveal>
                <WordsIn as="h3" text={s.title} className="mt-2 text-[30px] font-extrabold tracking-[-0.03em] sm:text-[38px]" />
                <Reveal delay={0.2} y={14}><p className="mt-3 max-w-[480px] text-[17px] leading-7 text-ink-muted">{s.text}</p></Reveal>
              </div>
              <Parallax className={i % 2 ? "lg:order-1" : ""} amount={40}><s.V /></Parallax>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* ---------- order modes ---------- */

export function Orders() {
  return (
    <section id="orders" className="scroll-mt-24 py-20 sm:py-28">
      <Container>
        <SectionHead eyebrow="Getting paid" title="No payment gateway needed" sub="By default, Buy now sends the product, its link and the shopper's address to you. How you take payment is up to you." className="mb-12" />
        <Parallax amount={24} tilt={3}><OrderModes /></Parallax>
      </Container>
    </section>
  );
}

/* ---------- AI ---------- */

export function Assistant() {
  return (
    <section id="ai" className="scroll-mt-24 overflow-hidden bg-ink py-20 text-white sm:py-28">
      <Container className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <Reveal><Eyebrow className="!text-[#ff8a7a]">AI shopping assistant</Eyebrow></Reveal>
          <WordsIn delay={0.05} text="A shop assistant that knows your whole catalogue" className="mt-3 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] sm:text-[48px]" />
          <Reveal delay={0.1}><p className="mt-4 text-[17px] leading-7 text-white/70 sm:text-[19px] sm:leading-8">Shoppers ask in plain words. The assistant answers with real products from your sheet, filters, compares and adds to the bag.</p></Reveal>
          <Stagger className="mt-8 space-y-3">
            {[[ShieldCheck, "Only real products", "Every product it shows is checked against your catalogue."], [Lock, "Never takes payment", "The final Pay is always a person's click."], [Lightning, "Works without an API key", "A built-in demo engine runs until you add your own model."]].map(([I, t, d]) => (
              <Item key={t} className="flex gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-tile bg-white/10"><I size={20} /></span><div><p className="font-semibold">{t}</p><p className="text-[14px] text-white/60">{d}</p></div></Item>
            ))}
          </Stagger>
        </div>
        <Parallax className="text-ink" amount={46} tilt={6}><AiChat /></Parallax>
      </Container>
    </section>
  );
}

/* ---------- branding ---------- */

export function Branding() {
  return (
    <section id="brand" className="scroll-mt-24 py-20 sm:py-28">
      <Container>
        <SectionHead eyebrow="Your brand" title="Try it: make the store yours" sub="Type a name, pick a look, tap a colour. It's the same preview you get in the admin." className="mb-12" />
        <Parallax amount={24} tilt={3}><BrandPlayground /></Parallax>
      </Container>
    </section>
  );
}

/* ---------- product tour video ---------- */

export function Tour() {
  const frame = useRef(null);
  const video = useRef(null);
  const on = useOnScreen(frame, "-30%");
  const reduced = useReducedMotion();
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const v = video.current;
    if (!v || failed) return;
    if (on && !paused && !reduced) v.play().catch(() => {}); else v.pause();
  }, [on, paused, reduced, failed]);
  const onErr = () => setTimeout(() => { const v = video.current; if (!v || v.networkState === 3) setFailed(true); }, 0);
  const { scrollYProgress } = useScroll({ target: frame, offset: ["start end", "center center"] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.92, 1]);
  return (
    <section id="tour" className="scroll-mt-24 bg-tile/50 py-20 sm:py-28">
      <Container>
        <SectionHead align="center" eyebrow="The tour" title="See it end to end" sub="Set up, branding, the storefront and the AI assistant: the real product, recorded in under a minute." />
        <motion.div ref={frame} style={reduced ? undefined : { scale }} className="relative mx-auto mt-12 aspect-video max-w-[1080px] overflow-hidden rounded-[24px] border border-border bg-white shadow-[0_40px_100px_-40px_rgba(0,0,0,.35)]">
          {failed ? (
            <img src="/media/looq-store-poster.jpg" alt="looq store admin and storefront" className="h-full w-full object-cover" />
          ) : (
            <video ref={video} className="h-full w-full object-cover" poster="/media/looq-store-poster.jpg" muted={muted} loop playsInline preload="metadata" aria-label="looq store product tour" onError={onErr}>
              <source src="/media/looq-store-demo.mp4" type="video/mp4" />
              <source src="/media/looq-store-demo.webm" type="video/webm" onError={onErr} />
            </video>
          )}
          {!failed && (
            <div className="absolute bottom-4 right-4 flex gap-2">
              <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play tour" : "Pause tour"} className="grid h-11 w-11 place-items-center rounded-full bg-ink/80 text-white backdrop-blur hover:bg-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">{paused ? <Play size={18} weight="fill" /> : <Pause size={18} weight="fill" />}</button>
              <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Turn sound on" : "Mute"} className="grid h-11 w-11 place-items-center rounded-full bg-ink/80 text-white backdrop-blur hover:bg-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">{muted ? <SpeakerSlash size={18} /> : <SpeakerHigh size={18} />}</button>
            </div>
          )}
        </motion.div>
      </Container>
    </section>
  );
}

/* ---------- open source ---------- */

export function OpenSource() {
  return (
    <section id="open-source" className="scroll-mt-24 bg-[#0f0f0f] py-20 text-white sm:py-28">
      <Container className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <div>
          <Reveal><Eyebrow className="!text-[#ff8a7a]">Open source · AGPL-3.0</Eyebrow></Reveal>
          <WordsIn delay={0.05} text="Run it on our subdomain, or own every line" className="mt-3 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] sm:text-[48px]" />
          <Reveal delay={0.1}><p className="mt-4 text-[17px] leading-7 text-white/70 sm:text-[19px] sm:leading-8">The storefront, the admin and the platform server are open source. Use the hosted version on yourname.looqstore.com, or self-host the whole thing and put it on your own domain.</p></Reveal>
          <Stagger className="mt-8 grid gap-3 sm:grid-cols-2">
            {[[Globe, "Your own domain", "When you self-host, point any domain at it."], [Cloud, "Runs anywhere", "Cloudflare Workers, or plain Node on any server."], [Table, "Your data, your sheet", "Products stay in your Google Sheet, Excel or Medusa."], [Code, "Fork it", "Change anything. Keep changes open under the AGPL."]].map(([I, t, d]) => (
              <Item key={t} className="rounded-card border border-white/10 bg-white/[0.03] p-4"><I size={22} className="text-[#ff8a7a]" /><p className="mt-3 font-semibold">{t}</p><p className="mt-1 text-[14px] text-white/60">{d}</p></Item>
            ))}
          </Stagger>
          <Reveal delay={0.15} className="mt-8 flex flex-wrap gap-3">
            <CtaButton href={GITHUB_URL} target="_blank" rel="noopener noreferrer" variant="light" icon={GithubLogo}>Storefront and admin</CtaButton>
            <CtaButton href={GITHUB_SERVER_URL} target="_blank" rel="noopener noreferrer" variant="ghost" icon={GithubLogo} className="!border-white/30 !bg-transparent !text-white hover:!border-white">Server</CtaButton>
          </Reveal>
        </div>
        <Parallax amount={40} tilt={5}><Terminal /></Parallax>
      </Container>
    </section>
  );
}

/* ---------- pricing ---------- */

export function Pricing() {
  const plans = [
    { name: "Self-hosted", price: "Free", per: "forever", note: "Open source, AGPL-3.0", cta: "Read the setup guide", href: "#open-source", items: ["Your own domain", "All order modes and the AI assistant", "Google Sheet, Excel, CSV or Medusa", "You run the server"] },
    { name: "Hosted", price: "₹299", per: "a month + GST", note: "Or ₹2,999 a year. Early access: join the list.", cta: "Start free", href: SIGNUP_URL, featured: true, items: ["yourname.looqstore.com with HTTPS", "Nothing to run or update", "All order modes and the AI assistant", "1,000 AI replies a month included", "No fee per order, ever"] },
  ];
  return (
    <section id="pricing" className="scroll-mt-24 py-20 sm:py-28">
      <Container>
        <SectionHead align="center" eyebrow="Pricing" title="Simple, and fair to small brands" sub="No commission on your sales. Payments go straight to you." />
        <Stagger className="mx-auto mt-12 grid max-w-[880px] gap-5 md:grid-cols-2">
          {plans.map((p) => (
            <Item key={p.name} className={`relative flex flex-col rounded-[24px] border p-7 ${p.featured ? "border-ink bg-ink text-white" : "border-border bg-white"}`}>
              {p.featured && <span className="absolute -top-3 left-7 rounded-pill bg-accent px-3 py-1 text-caption font-bold text-white">Most stores pick this</span>}
              <p className="text-title">{p.name}</p>
              <p className="mt-4 flex flex-wrap items-baseline gap-x-2"><span className="whitespace-nowrap text-[44px] font-extrabold tracking-[-0.04em]">{p.price}</span><span className={p.featured ? "text-white/60" : "text-ink-muted"}>{p.per}</span></p>
              <p className={`text-[14px] ${p.featured ? "text-white/60" : "text-ink-muted"}`}>{p.note}</p>
              <ul className="mt-6 flex-1 space-y-2.5">
                {p.items.map((x) => <li key={x} className="flex gap-2 text-[15px]"><Check size={18} weight="bold" className={p.featured ? "text-[#4ade80]" : "text-success"} />{x}</li>)}
              </ul>
              <CtaButton href={p.href} variant={p.featured ? "light" : "ghost"} className="mt-7 w-full">{p.cta}</CtaButton>
            </Item>
          ))}
        </Stagger>
      </Container>
    </section>
  );
}

/* ---------- FAQ ---------- */

const FAQ = [
  ["Can I use my own domain?", "On the hosted version every store gets a looq subdomain, like yourname.looqstore.com. To use your own domain, self-host looq store (it's open source) and point your domain at it."],
  ["Do I need a payment gateway?", "No. By default Buy now sends the order with the product, its link and the address to your WhatsApp or Telegram, and you agree on payment there. You can add your own UPI QR, or connect your own Stripe or Razorpay keys for full checkout."],
  ["Does looq change my sheet?", "Your product tabs are only read, never edited. Orders can be saved to a separate Orders tab so you see everything in one place."],
  ["What if my columns are messy?", "looq maps your columns for you and asks you to confirm anything it isn't sure about. If you rename or remove a column later, it flags it instead of breaking your shop."],
  ["Does the AI need an API key?", "No. A built-in demo engine works out of the box. Add your own model key when you want full answers. It only shows real products from your catalogue and can never complete a payment."],
  ["I already run Medusa. Can I use it?", "Yes. Point looq store at your Medusa backend and you get the storefront, the AI assistant and the order modes on top of it."],
  ["Why ₹299, and what if I sell a lot?", "The price covers hosting, HTTPS and the AI assistant with room to spare, so it stays flat. We never take a cut of your orders. If your shop needs more than 1,000 AI replies a month, add your own model key and it keeps working with no extra charge from us."],
  ["What does AGPL-3.0 mean for me?", "You can use, change and self-host it for free. If you offer a modified version to others over a network, you share those changes under the same licence."],
];
export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" className="scroll-mt-24 bg-tile/50 py-20 sm:py-28">
      <Container className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <SectionHead eyebrow="FAQ" title="Questions sellers ask us" sub="Something else? Self-hosters can read the docs in the repo." />
        <div className="divide-y divide-border rounded-[24px] border border-border bg-white">
          {FAQ.map(([q, a], i) => {
            const on = open === i;
            return (
              <div key={q}>
                <h3>
                  <button type="button" onClick={() => setOpen(on ? -1 : i)} aria-expanded={on} className="flex w-full items-center gap-4 px-6 py-5 text-left text-[16px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink">
                    <span className="flex-1">{q}</span>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-tile">{on ? <Minus size={16} weight="bold" /> : <Plus size={16} weight="bold" />}</span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease }} className="overflow-hidden">
                      <p className="px-6 pb-5 text-[15px] leading-7 text-ink-muted">{a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}

/* ---------- final CTA + footer ---------- */

export function FinalCta() {
  return (
    <section className="py-20 sm:py-28">
      <Container>
        <Reveal className="relative overflow-hidden rounded-[32px] bg-accent px-6 py-16 text-center text-white sm:px-12 sm:py-20">
          <motion.div className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full bg-white/15 blur-3xl" animate={{ x: [0, 60, 0], y: [0, 30, 0] }} transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }} aria-hidden="true" />
          <Storefront size={40} className="mx-auto" />
          <h2 className="mx-auto mt-4 max-w-[760px] text-[36px] font-extrabold leading-[1.03] tracking-[-0.04em] sm:text-[56px]">Your sheet. Your store. Live in minutes.</h2>
          <p className="mx-auto mt-4 max-w-[520px] text-[17px] text-white/80">Connect a sheet, pick a colour, share your link. Orders arrive on WhatsApp.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <CtaButton href={SIGNUP_URL} variant="light" icon={ArrowRight}>Start free</CtaButton>
            <CtaButton href={GITHUB_URL} target="_blank" rel="noopener noreferrer" variant="ghost" icon={GithubLogo} className="!border-white/40 !bg-transparent !text-white hover:!border-white">Self-host it</CtaButton>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="overflow-hidden border-t border-border pt-14">
      <Container className="grid gap-8 sm:grid-cols-[1.5fr_1fr_1fr]">
        <div><p className="text-[20px] font-extrabold tracking-[-0.03em]">looq store</p><p className="mt-2 max-w-[320px] text-[14px] text-ink-muted">Turn a Google Sheet into a store. Open source under AGPL-3.0.</p></div>
        <nav aria-label="Product"><p className="text-label font-semibold">Product</p><ul className="mt-3 space-y-2 text-[14px] text-ink-muted">{[["How it works", "/#how"], ["Getting paid", "/#orders"], ["AI assistant", "/#ai"], ["Pricing", "/#pricing"], ["Privacy policy", "/privacy"], ["Terms of service", "/terms"]].map(([l, h]) => <li key={h}><a href={h} className="hover:text-ink">{l}</a></li>)}</ul></nav>
        <nav aria-label="Open source"><p className="text-label font-semibold">Open source</p><ul className="mt-3 space-y-2 text-[14px] text-ink-muted">{[["Frontend on GitHub", GITHUB_URL], ["Server on GitHub", GITHUB_SERVER_URL], ["Licence (AGPL-3.0)", `${GITHUB_URL}/blob/main/LICENSE`], ["Self-host guide", `${GITHUB_SERVER_URL}/blob/main/docs/deploy-cloudflare.md`]].map(([l, h]) => <li key={l}><a href={h} target="_blank" rel="noopener noreferrer" className="hover:text-ink">{l}</a></li>)}</ul></nav>
      </Container>
      <Container className="mt-10 flex flex-wrap justify-between gap-2 text-caption text-ink-muted"><span>© {new Date().getFullYear()} looq</span><span>Made for small brands</span></Container>
      <Reveal y={60}>
        <p aria-hidden="true" className="mt-6 select-none whitespace-nowrap text-center text-[25vw] font-extrabold leading-[0.78] tracking-[-0.07em] text-ink">looq<span className="text-accent">.</span></p>
      </Reveal>
    </footer>
  );
}
