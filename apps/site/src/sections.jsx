import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import {
  ArrowRight, Check, Cloud, Code, CreditCard, Cube, FileCsv, GithubLogo, Globe, HardDrives, Lightning, Lock, MicrosoftExcelLogo,
  Pause, PencilSimpleLine, Play, QrCode, ShieldCheck, Sparkle, SpeakerHigh, SpeakerSlash, Storefront, Table, TelegramLogo, WhatsappLogo,
} from "@phosphor-icons/react";
import StoreFilm from "./StoreFilm";
import { AiStore, BrandPlayground, BrandVisual, ConnectVisual, DmFlood, MessySheet, OrderModes, SellVisual, Terminal } from "./demos";
import { API_URL, GITHUB_SERVER_URL, GITHUB_URL, SIGNUP_URL, SUPPORT_EMAIL } from "./lib";
import { AI_INTRO, AI_POINTS, DEFINITION, HOW_STEPS, INTEGRATIONS, OSS_POINTS, PLANS, SELF_HOST_GUIDE_URL, SOURCES } from "./siteData";
import { POSTS, inlineText, readingMinutes } from "./blog/lib.js";
import { openLogin } from "./signupStore";
import { Container, CtaButton, Eyebrow, Item, Parallax, Reveal, SectionHead, Stagger, Wordmark, WordsIn, ease, useOnScreen } from "./ui";

const textLink = "font-semibold text-ink underline underline-offset-2 hover:text-accent";

/* ---------- hero ---------- */

/** The word in the headline that swaps every ~2s. It is decoration only: hidden from screen readers and drawn with CSS ::after, so no word
 *  of it lands in the page text and the <h1> around it stays one fixed sentence. Its box is as wide as the widest word, so the line never
 *  jumps. Reduced motion keeps the first word. */
function RotatingWord() {
  const reduced = useReducedMotion();
  const words = SOURCES.map((x) => x.word);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced) return undefined;
    const id = setInterval(() => setI((x) => (x + 1) % words.length), 2200);
    return () => clearInterval(id);
  }, [reduced]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span aria-hidden="true" className="relative -mb-[0.1em] inline-grid overflow-hidden rounded-[0.16em] bg-accent px-[0.2em] pb-[0.1em] pt-[0.02em] align-bottom">
      {words.map((w) => <span key={w} data-w={w} className="invisible col-start-1 row-start-1 whitespace-nowrap after:content-[attr(data-w)]" />)}
      <AnimatePresence initial={false} mode="wait">
        <motion.span key={words[i]} data-w={words[i]} className="col-start-1 row-start-1 whitespace-nowrap text-ink after:content-[attr(data-w)]" initial={{ y: "65%", opacity: 0, filter: "blur(8px)" }} animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }} exit={{ y: "-65%", opacity: 0, filter: "blur(8px)" }} transition={{ duration: 0.32, ease }} />
      </AnimatePresence>
    </span>
  );
}

export function Hero() {
  return (
    <section className="relative overflow-hidden pb-14 pt-[100px] sm:pb-20 sm:pt-[104px] lg:pt-[96px]">
      <div className="pointer-events-none absolute -right-40 -top-40 h-[640px] w-[640px] rounded-full bg-accent/10 blur-[120px]" aria-hidden="true" />
      <Container className="relative grid items-center gap-12 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12">
        <div className="min-w-0">
          <Reveal>
            <a href="/#how" className="inline-flex items-center gap-2 rounded-pill border border-border bg-white px-3 py-1.5 text-label font-semibold text-ink hover:border-ink">
              <span className="rounded-pill bg-ink px-2 py-0.5 text-[11px] font-bold text-white">New</span> For Instagram and WhatsApp sellers <ArrowRight size={13} weight="bold" />
            </a>
          </Reveal>
          <Reveal delay={0.05}>
            <h1 className="mt-6 text-[44px] font-extrabold leading-[0.98] tracking-[-0.045em] text-ink sm:text-[64px] lg:text-[54px] xl:text-[68px]">
              Turn your{" "}
              <br />
              <span className="sr-only">{SOURCES[0].word}</span>
              <RotatingWord />{" "}
              <br />into a shop.
            </h1>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="mt-6 max-w-[520px] text-[18px] leading-8 text-ink-muted sm:text-[20px]">
              Get your own shop website at <span className="font-semibold text-ink">yourname.looqstore.com</span>. Add products from a Google Sheet or Excel file, or type them in. Share the link on Instagram or WhatsApp, and every order comes straight to your WhatsApp. No coding, no payment gateway to set up.
            </p>
          </Reveal>
          <Reveal delay={0.18} className="mt-8 flex flex-wrap items-center gap-3">
            <CtaButton href={SIGNUP_URL} icon={ArrowRight} data-cta="hero-signup">Create my shop</CtaButton>
            <CtaButton href="/#tour" variant="ghost" icon={Play} data-cta="hero-tour">Watch the tour</CtaButton>
          </Reveal>
          <Reveal delay={0.24}>
            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[14px] text-ink-muted">
              {["No coding needed", "Orders come on WhatsApp", "One link for your Instagram bio"].map((t) => (
                <li key={t} className="flex items-center gap-1.5"><Check size={15} weight="bold" className="text-success" />{t}</li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={0.3}>
            <section aria-labelledby="what-is" className="mt-8 max-w-[520px] border-t border-border pt-5">
              <h2 id="what-is" className="text-[13px] font-semibold text-ink">What is looq store?</h2>
              <p className="mt-1.5 text-[14px] leading-6 text-ink-muted">{DEFINITION}</p>
            </section>
          </Reveal>
        </div>
        <Reveal delay={0.1} y={40} className="min-w-0"><StoreFilm /></Reveal>
      </Container>
    </section>
  );
}

/* ---------- works with ---------- */

/** Big recognisable marks for each way in. Drawn inline (no extra files); the label under each is all the text there is. */
const MARKS = {
  sheet: () => (
    <svg viewBox="0 0 48 64" className="h-full w-full" aria-hidden="true"><path d="M6 0h25l17 17v43a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4z" fill="#23A566" /><path d="M31 0l17 17H35a4 4 0 0 1-4-4z" fill="#0F7A47" /><rect x="11" y="30" width="26" height="22" rx="2" fill="#fff" /><path d="M11 37h26M11 44.5h26M23 30v22" stroke="#23A566" strokeWidth="2.4" /></svg>
  ),
  excel: () => (
    <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true"><rect x="14" y="6" width="46" height="52" rx="6" fill="#33C481" /><rect x="14" y="6" width="46" height="26" rx="6" fill="#21A366" /><rect x="40" y="32" width="20" height="26" rx="4" fill="#107C41" /><path d="M14 32h26v26H20a6 6 0 0 1-6-6z" fill="#185C37" /><rect x="2" y="16" width="36" height="32" rx="6" fill="#107C41" /><path d="M13 25l12 14M25 25L13 39" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" /></svg>
  ),
  csv: () => (
    <svg viewBox="0 0 48 64" className="h-full w-full" aria-hidden="true"><path d="M6 0h25l17 17v43a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4z" fill="#0F766E" /><path d="M31 0l17 17H35a4 4 0 0 1-4-4z" fill="#0A4F4A" /><text x="24" y="48" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" fontSize="15" fontWeight="800" fill="#fff">CSV</text></svg>
  ),
  medusa: () => (
    <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true"><path d="M32 4l24 14v28L32 60 8 46V18z" fill="#7C3AED" /><path d="M32 4l24 14-24 14L8 18z" fill="#A78BFA" /><path d="M32 32v28L8 46V18z" fill="#6D28D9" /></svg>
  ),
  admin: () => (
    <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true"><rect x="4" y="4" width="56" height="56" rx="14" fill="#111" /><path d="M20 44l2-9 18-18a3.5 3.5 0 0 1 5 0l2 2a3.5 3.5 0 0 1 0 5L29 42z" fill="#FFCC00" /><path d="M20 44l2-9 7 7z" fill="#fff" /></svg>
  ),
};
const MARK_SIZE = { sheet: "h-[84px] w-[63px]", csv: "h-[84px] w-[63px]", excel: "h-[84px] w-[84px]", medusa: "h-[84px] w-[84px]", admin: "h-[84px] w-[84px]" };
const INTEGRATION_ICONS = [WhatsappLogo, TelegramLogo, QrCode, CreditCard, CreditCard, Cloud, HardDrives, Sparkle];
export function WorksWith() {
  const tools = INTEGRATIONS.map((l, i) => [INTEGRATION_ICONS[i], l]);
  const row = [...tools, ...tools];
  return (
    <section id="works-with" aria-labelledby="works-with-title" className="scroll-mt-24 border-y border-border/70 bg-white/50 py-14 sm:py-[72px]">
      <Container>
        <div className="mx-auto max-w-[720px] text-center">
          <Reveal y={12}><Eyebrow>Works with</Eyebrow></Reveal>
          <WordsIn id="works-with-title" text="Start from what you already have" className="mt-3 text-[30px] font-extrabold leading-[1.08] tracking-[-0.035em] text-ink sm:text-[42px]" />
          <Reveal delay={0.2} y={14}><p className="mt-3 text-[16px] text-ink-muted sm:text-[18px]">A sheet, a file, or just type.</p></Reveal>
        </div>
        <Stagger className="mx-auto mt-10 flex max-w-[960px] flex-wrap items-end justify-center gap-x-8 gap-y-8 sm:gap-x-12" role="list" aria-label="Ways to bring in your products">
          {SOURCES.map((s) => {
            const Mark = MARKS[s.id];
            return (
              <Item key={s.id}>
                <div role="listitem" aria-label={s.name} className="group flex w-[104px] flex-col items-center gap-3 sm:w-[120px]">
                  <span className={`grid place-items-center transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105 ${MARK_SIZE[s.id]} sm:scale-[1.15]`}><Mark /></span>
                  <span className="mt-1 whitespace-nowrap text-center text-[14px] font-bold tracking-[-0.01em] text-ink" aria-hidden="true">{s.name}</span>
                  <span className="sr-only">{s.text}</span>
                </div>
              </Item>
            );
          })}
        </Stagger>
        <p className="mt-9 text-center text-label font-semibold uppercase tracking-[0.14em] text-ink-muted">And plugs into</p>
        <p className="sr-only">Also works with {INTEGRATIONS.join(", ")}.</p>
        <div className="relative mt-4 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]" aria-hidden="true">
          <div className="flex w-max animate-marquee gap-3 motion-reduce:animate-none">
            {row.map(([I, l], k) => (
              <span key={k} className="flex items-center gap-2 whitespace-nowrap rounded-pill border border-border bg-white px-4 py-2 text-[14px] font-semibold text-ink"><I size={18} />{l}</span>
            ))}
          </div>
        </div>
      </Container>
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
          <motion.p initial={{ opacity: 0, y: 14, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 20 }} className="text-[26px] font-extrabold tracking-[-0.03em] text-ink">
            <span className="rounded-[10px] bg-accent px-2.5 py-0.5">With looq: an afternoon</span>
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

const VISUALS = [ConnectVisual, BrandVisual, SellVisual];
const STEPS = HOW_STEPS.map((s, i) => ({ ...s, V: VISUALS[i] }));
/** The dot on the progress rail: grey until the step's middle reaches the middle of the screen, then it fills and pops. */
function RailDot({ n }) {
  const ref = useRef(null);
  const on = useOnScreen(ref, "-48% 0px -48% 0px");
  const [seen, setSeen] = useState(false);
  useEffect(() => { if (on) setSeen(true); }, [on]);
  return (
    <span ref={ref} aria-hidden="true" className="absolute left-[-32px] top-3 z-10 -translate-x-1/2 lg:left-1/2 lg:top-1/2 lg:-translate-y-1/2">
      <motion.span animate={{ scale: seen ? 1 : 0.7, backgroundColor: seen ? "var(--ls-accent)" : "#ffffff" }} transition={{ type: "spring", stiffness: 380, damping: 18 }}
        className={`grid h-9 w-9 place-items-center rounded-full border-2 text-[12px] font-bold ${seen ? "border-transparent text-ink" : "border-border text-ink-muted"}`}>
        {n}
      </motion.span>
    </span>
  );
}

export function HowItWorks() {
  const rail = useRef(null);
  const { scrollYProgress } = useScroll({ target: rail, offset: ["start 60%", "end 50%"] });
  return (
    <section id="how" className="scroll-mt-24 py-20 sm:py-28">
      <Container>
        <SectionHead align="center" eyebrow="How it works" title="Your shop in three steps" sub="Most sellers go from product list to first order in an afternoon." />
        <div ref={rail} className="relative mt-14 space-y-16 pl-12 sm:space-y-24 lg:pl-0">
          <span aria-hidden="true" className="absolute bottom-0 left-4 top-0 w-[2px] -translate-x-1/2 rounded-full bg-border lg:left-1/2" />
          <motion.span aria-hidden="true" style={{ scaleY: scrollYProgress }} className="absolute bottom-0 left-4 top-0 w-[2px] origin-top -translate-x-1/2 rounded-full bg-accent lg:left-1/2" />
          {STEPS.map((s, i) => (
            <div key={s.n} className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-24 [&>*]:min-w-0">
              <RailDot n={i + 1} />
              <div>
                <Reveal y={20}><span className="inline-block rounded-[14px] bg-accent px-3.5 py-1.5 text-[34px] font-extrabold leading-none tracking-[-0.04em] text-ink sm:text-[44px]">{s.n}</span></Reveal>
                <WordsIn as="h3" text={s.title} className="mt-2 text-[30px] font-extrabold tracking-[-0.03em] sm:text-[38px]" />
                <Reveal delay={0.2} y={14}><p className="mt-3 max-w-[480px] text-[17px] leading-7 text-ink-muted">{s.text}</p></Reveal>
              </div>
              <Parallax amount={40}><s.V /></Parallax>
            </div>
          ))}
        </div>
        <p className="mt-12 text-center text-[15px] text-ink-muted">Selling from a spreadsheet? <a href="/google-sheets-online-store" data-cta="how-sheets-page" className={textLink}>See how to set up your Google Sheet as a store</a></p>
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
        <p className="mt-8 text-[15px] text-ink-muted"><a href="/whatsapp-online-store" data-cta="orders-whatsapp-page" className={textLink}>Follow one order from your shop to your WhatsApp</a></p>
      </Container>
    </section>
  );
}

/* ---------- AI ---------- */

export function Assistant() {
  const icons = [ShieldCheck, Lock, Lightning];
  return (
    <section id="ai" className="relative scroll-mt-24 overflow-hidden py-20 sm:py-28">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-accent-soft/50 to-transparent" aria-hidden="true" />
      <div className="pointer-events-none absolute -left-40 top-1/3 h-[420px] w-[420px] rounded-full bg-accent/[0.07] blur-[110px]" aria-hidden="true" />
      <Container className="relative grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
        <div className="min-w-0">
          <Reveal><Eyebrow>AI shopping assistant</Eyebrow></Reveal>
          <WordsIn delay={0.05} text="A shop assistant that knows your whole catalogue" className="mt-3 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[46px]" />
          <Reveal delay={0.1}><p className="mt-4 text-[17px] leading-7 text-ink-muted sm:text-[18px] sm:leading-8">{AI_INTRO}</p></Reveal>
          <Stagger className="mt-7 space-y-2.5">
            {AI_POINTS.map(([t, d], i) => [icons[i], t, d]).map(([I, t, d]) => (
              <Item key={t} className="flex items-start gap-3.5 rounded-card border border-border bg-white/80 p-3.5 backdrop-blur-sm"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-tile bg-accent text-ink"><I size={20} weight="duotone" aria-hidden="true" /></span><div className="min-w-0"><p className="font-semibold text-ink">{t}</p><p className="mt-0.5 text-[14px] leading-[1.45] text-ink-muted">{d}</p></div></Item>
            ))}
          </Stagger>
        </div>
        <Parallax className="min-w-0" amount={30} tilt={3}><AiStore /></Parallax>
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
  const near = useOnScreen(frame, "300px");
  const [loaded, setLoaded] = useState(false); // the 18 MB video is only fetched once the tour is close to the viewport
  useEffect(() => { if (near) setLoaded(true); }, [near]);
  const reduced = useReducedMotion();
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const v = video.current;
    if (!v || failed) return;
    if (on && !paused && !reduced) v.play().catch(() => {}); else v.pause();
  }, [on, paused, reduced, failed, loaded]);
  const onErr = () => setTimeout(() => { const v = video.current; if (!v || v.networkState === 3) setFailed(true); }, 0);
  const { scrollYProgress } = useScroll({ target: frame, offset: ["start end", "center center"] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.92, 1]);
  return (
    <section id="tour" className="scroll-mt-24 py-20 sm:py-28">
      <Container>
        <SectionHead align="center" eyebrow="The tour" title="See it end to end" sub="Set up, branding, the storefront and the AI assistant: the real product, recorded in under a minute." />
        <motion.div ref={frame} style={reduced ? undefined : { scale }} className="relative mx-auto mt-12 aspect-video max-w-[1080px] overflow-hidden rounded-[24px] border border-border bg-white shadow-[0_40px_100px_-40px_rgba(0,0,0,.35)]">
          {failed ? (
            <img src="/media/looq-store-poster.jpg" alt="looq store admin and storefront" width="1920" height="1080" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          ) : (
            <video ref={video} className="h-full w-full object-cover" poster="/media/looq-store-poster.jpg" muted={muted} loop playsInline preload="none" aria-label="looq store product tour" onError={onErr}>
              {loaded && <source src="/media/looq-store-demo.mp4" type="video/mp4" />}
              {loaded && <source src="/media/looq-store-demo.webm" type="video/webm" onError={onErr} />}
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
            {OSS_POINTS.map(([t, d], i) => [[Globe, Cloud, Table, Code][i], t, d]).map(([I, t, d]) => (
              <Item key={t} className="rounded-card border border-white/10 bg-white/[0.03] p-4"><I size={22} className="text-[#ff8a7a]" /><p className="mt-3 font-semibold">{t}</p><p className="mt-1 text-[14px] text-white/60">{d}</p></Item>
            ))}
          </Stagger>
          <Reveal delay={0.15} className="mt-8 flex flex-wrap gap-3">
            <CtaButton href={GITHUB_URL} target="_blank" rel="noopener noreferrer" icon={GithubLogo} data-cta="oss-github">Storefront and admin</CtaButton>
            <CtaButton href={GITHUB_SERVER_URL} target="_blank" rel="noopener noreferrer" variant="ghost" icon={GithubLogo} className="!border-white/30 !bg-transparent !text-white hover:!border-white" data-cta="oss-github-server">Server</CtaButton>
          </Reveal>
        </div>
        <Parallax amount={40} tilt={5}><Terminal /></Parallax>
      </Container>
    </section>
  );
}

/* ---------- pricing ---------- */

/** Live price for the visitor's country plus any seasonal offer (set from the owner dashboard). Falls back to the static plan. */
function useLivePricing() {
  const [p, setP] = useState(null);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`${API_URL}/api/platform/pricing`, { signal: ctrl.signal, credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null)).then((j) => { const d = j?.data ?? j; if (d && typeof d.price === "number") setP(d); }).catch(() => {});
    return () => ctrl.abort();
  }, []);
  return p;
}
const money = (sym, v) => `${sym}${Number.isInteger(v) ? v.toLocaleString("en-IN") : v.toFixed(2)}`;
const endDate = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long" }) : "");

/** `details` (home page) adds the link to /pricing; the pricing page itself leaves it out. `head={false}` drops the section
 *  heading, for a page whose own title already says "Pricing"; the plan names then move up to h2. */
export function Pricing({ details = false, head = true }) {
  const live = useLivePricing();
  const PlanName = head ? "h3" : "h2";
  return (
    <section id="pricing" className={`scroll-mt-24 ${head ? "py-20 sm:py-28" : "py-12"}`}>
      <Container>
        {head && <SectionHead align="center" eyebrow="Pricing" title="Simple, and fair to small brands" sub="No commission on your sales. Payments go straight to you." />}
        <Stagger className={`mx-auto grid max-w-[880px] gap-5 md:grid-cols-2 ${head ? "mt-12" : ""}`}>
          {PLANS.map((p) => (
            <Item key={p.name} className={`relative flex flex-col rounded-[24px] border p-7 ${p.featured ? "border-ink bg-ink text-white" : "border-border bg-white"}`}>
              {p.featured && <span className="absolute -top-3 left-7 rounded-pill bg-accent px-3 py-1 text-caption font-bold text-ink">{p.featured && live?.offer ? `\u{1F384} ${live.offer.label}` : "Easiest to start"}</span>}
              <PlanName className="text-title">{p.name}</PlanName>
              <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
                {p.featured && live?.compareAt ? <s className="text-[24px] font-bold text-white/50" aria-label={`Regular price ${money(live.symbol, live.compareAt)}`}>{money(live.symbol, live.compareAt)}</s> : null}
                <span className="whitespace-nowrap text-[44px] font-extrabold tracking-[-0.04em]">{p.featured && live ? money(live.symbol, live.price) : p.price}</span>
                <span className={p.featured ? "text-white/60" : "text-ink-muted"}>{p.per}</span>
              </p>
              <p className={`text-[14px] ${p.featured ? "text-white/60" : "text-ink-muted"}`}>{p.featured && live ? `${live.taxNote.replace(/^\((.*)\)$/, "$1").replace(/^./, (c) => c.toUpperCase())}. Billed monthly in advance. No free trial. Cancel any time.` : p.note}</p>
              {p.featured && live?.offer?.endsAt && <p className="mt-1 text-[14px] font-semibold text-[#4ade80]">Offer ends {endDate(live.offer.endsAt)}</p>}
              {p.featured && live?.chargedNote && <p className="mt-1 text-[13px] text-white/50">{live.chargedNote}</p>}
              <ul className="mt-6 flex-1 space-y-2.5">
                {p.items.map((x) => <li key={x} className="flex gap-2 text-[15px]"><Check size={18} weight="bold" className={`mt-0.5 shrink-0 ${p.featured ? "text-[#4ade80]" : "text-success"}`} />{x}</li>)}
              </ul>
              <CtaButton href={p.href} data-cta={p.external ? "pricing-selfhost" : "pricing-hosted"} variant={p.featured ? "primary" : "ghost"} className="mt-7 w-full" {...(p.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{p.cta}</CtaButton>
            </Item>
          ))}
        </Stagger>
        {details && <p className="mt-8 text-center text-[15px] text-ink-muted"><a href="/pricing" data-cta="pricing-page" className={textLink}>See what you pay, when you pay it and what is not included</a></p>}
        <Reveal delay={0.1}>
          <p className="mt-8 text-center text-[14px] text-ink-muted">Need more AI replies, several shops or help setting up? <a href={`mailto:${SUPPORT_EMAIL}`} data-contact="" data-cta="pricing-contact" className="font-semibold text-ink underline underline-offset-2 hover:text-accent">Contact us</a></p>
        </Reveal>
      </Container>
    </section>
  );
}

/* ---------- guides ---------- */

/** Every blog post, as plain links in the prerendered HTML. */
export function Guides() {
  return (
    <section id="guides" aria-labelledby="guides-title" className="scroll-mt-24 py-20 sm:py-28">
      <Container>
        <h2 id="guides-title" className="text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[48px]">Guides for sellers</h2>
        <p className="mt-4 max-w-[640px] text-[17px] leading-7 text-ink-muted">What selling online costs, how to take orders on WhatsApp and how the store builders compare. Claims come with their sources.</p>
        <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {POSTS.map((p) => (
            <li key={p.slug} className="relative rounded-card border border-border bg-white p-5 transition-colors hover:border-ink focus-within:border-ink">
              <h3 className="text-[18px] font-bold leading-[1.3] tracking-[-0.015em]"><a href={`/blog/${p.slug}`} className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ink">{inlineText(p.title)}</a></h3>
              <p className="mt-2 text-[14px] leading-6 text-ink-muted">{p.description}</p>
              <p className="mt-3 text-caption text-ink-muted">{readingMinutes(p)} min read</p>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-[15px]"><a href="/blog" className={textLink}>All guides on the blog</a></p>
      </Container>
    </section>
  );
}

/* ---------- final CTA + footer ---------- */

export function FinalCta() {
  return (
    <section className="py-20 sm:py-28">
      <Container>
        <Reveal className="relative overflow-hidden rounded-[32px] bg-accent px-6 py-16 text-center text-ink sm:px-12 sm:py-20">
          <motion.div className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full bg-white/30 blur-3xl" animate={{ x: [0, 60, 0], y: [0, 30, 0] }} transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }} aria-hidden="true" />
          <Storefront size={40} className="mx-auto" />
          <h2 className="mx-auto mt-4 max-w-[760px] text-[36px] font-extrabold leading-[1.03] tracking-[-0.04em] sm:text-[56px]">Your products. Your store. Live in minutes.</h2>
          <p className="mx-auto mt-4 max-w-[520px] text-[17px] text-ink/80">Bring a sheet, a file or your Medusa store, pick a colour, share your link. Orders arrive on WhatsApp.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <CtaButton href={SIGNUP_URL} icon={ArrowRight} className="!bg-ink !text-white hover:!bg-ink/85" data-cta="final-signup">Get started</CtaButton>
            <CtaButton href={GITHUB_URL} target="_blank" rel="noopener noreferrer" variant="ghost" icon={GithubLogo} className="!border-ink/40 !bg-transparent !text-ink hover:!border-ink" data-cta="final-selfhost">Self-host it</CtaButton>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="overflow-hidden border-t border-border pt-14">
      <Container className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div><Wordmark /><p className="mt-2 max-w-[320px] text-[14px] text-ink-muted">Turn a Google Sheet, Excel file or CSV into a store. Open source under AGPL-3.0.</p></div>
        <nav aria-label="Product"><p className="text-label font-semibold">Product</p><ul className="mt-3 space-y-2 text-[14px] text-ink-muted">{[["How it works", "/#how"], ["Google Sheets store", "/google-sheets-online-store"], ["WhatsApp store", "/whatsapp-online-store"], ["Getting paid", "/#orders"], ["AI assistant", "/#ai"], ["Pricing", "/pricing"], ["Blog", "/blog"]].map(([l, h]) => <li key={h}><a href={h} className="hover:text-ink">{l}</a></li>)}</ul></nav>
        <nav aria-label="Company"><p className="text-label font-semibold">Company</p><ul className="mt-3 space-y-2 text-[14px] text-ink-muted">{[["About", "/about"], ["Contact", "/contact"], ["Privacy policy", "/privacy"], ["Terms of service", "/terms"], ["Refunds and cancellation", "/refunds"]].map(([l, h]) => <li key={h}><a href={h} data-cta={h === "/contact" ? "footer-contact" : undefined} className="hover:text-ink">{l}</a></li>)}<li><a href="/?login=1" onClick={(e) => { e.preventDefault(); openLogin(e.currentTarget); }} data-cta="footer-login" className="hover:text-ink">Shop owner log in</a></li></ul></nav>
        <nav aria-label="Open source"><p className="text-label font-semibold">Open source</p><ul className="mt-3 space-y-2 text-[14px] text-ink-muted">{[["Frontend on GitHub", GITHUB_URL], ["Server on GitHub", GITHUB_SERVER_URL], ["Licence (AGPL-3.0)", `${GITHUB_URL}/blob/main/LICENSE`], ["Self-host guide", SELF_HOST_GUIDE_URL]].map(([l, h]) => <li key={l}><a href={h} target="_blank" rel="noopener noreferrer" className="hover:text-ink">{l}</a></li>)}</ul></nav>
      </Container>
      <Container className="mt-10 flex flex-wrap justify-between gap-2 text-caption text-ink-muted"><span>© {new Date().getFullYear()} looq</span><span>Made for small brands</span></Container>
      {/* the page ends here, so the usual -80px reveal margin is never reached on short phones: reveal as soon as any of it shows */}
      <Reveal as="p" aria-hidden="true" margin="0px" className="mt-6 select-none whitespace-nowrap text-center text-[25vw] font-extrabold leading-[0.78] tracking-[-0.07em] text-ink">looq<span className="text-accent-strong">.</span></Reveal>
    </footer>
  );
}
