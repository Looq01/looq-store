import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ChatCircleDots, Check, CreditCard, Globe, Lock, PaperPlaneRight, QrCode, ShoppingBag, Sparkle, Storefront, Table, TelegramLogo, WhatsappLogo,
} from "@phosphor-icons/react";
import { IMG } from "./lib";
import { ease, useOnScreen, useTick, useTyped } from "./ui";

/* ---------- shared bits ---------- */

export function Phone({ children, className = "", label }) {
  return (
    <div className={`relative mx-auto w-[260px] rounded-[42px] bg-[#111] p-[10px] shadow-[0_30px_80px_-20px_rgba(0,0,0,.35)] sm:w-[280px] ${className}`} role="img" aria-label={label}>
      <div className="absolute left-1/2 top-[16px] z-20 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-[#111]" aria-hidden="true" />
      <div className="relative h-[520px] overflow-hidden rounded-[33px] bg-white sm:h-[560px]">{children}</div>
    </div>
  );
}

export function Browser({ url, children, className = "" }) {
  return (
    <div className={`overflow-hidden rounded-[18px] border border-border bg-white shadow-[0_30px_80px_-30px_rgba(0,0,0,.28)] ${className}`}>
      <div className="flex items-center gap-2 border-b border-border bg-tile px-4 py-2.5" aria-hidden="true">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" /><span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" /><span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        <span className="mx-auto flex min-w-0 items-center gap-1.5 truncate rounded-pill bg-white px-3 py-1 text-[12px] text-ink-muted"><Lock size={11} weight="bold" />{url}</span>
      </div>
      {children}
    </div>
  );
}

const PRODUCTS = [
  { name: "Linen shirt", price: "₹1,799", img: IMG.shirt },
  { name: "Summer dress", price: "₹2,499", img: IMG.dress },
  { name: "Denim jacket", price: "₹2,999", img: IMG.jacket },
  { name: "Wide jeans", price: "₹1,999", img: IMG.jeans },
  { name: "Canvas sneakers", price: "₹2,299", img: IMG.sneakers },
  { name: "Wool coat", price: "₹4,999", img: IMG.coat },
];

/* ---------- problem: the DM flood ---------- */

const DMS = ["Is the blue one in M?", "Price pls 🙏", "Still available??", "Can you send COD?", "Which colours?", "Ordered yesterday, any update?", "Size chart?", "Hi! Do you ship to Pune?"];
export function DmFlood() {
  const ref = useRef(null);
  const on = useOnScreen(ref);
  const n = useTick(900, on);
  const shown = Array.from({ length: Math.min(4, n + 1) }, (_, i) => DMS[(n - i + DMS.length * 10) % DMS.length]);
  return (
    <div ref={ref} className="relative h-[300px] overflow-hidden rounded-card border border-border bg-tile p-4" aria-label="Messages piling up in a chat inbox" role="img">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-label font-semibold text-ink">Inbox</span>
        <motion.span key={n} initial={{ scale: 1.25 }} animate={{ scale: 1 }} className="rounded-pill bg-accent px-2.5 py-0.5 text-caption font-bold text-white">{Math.min(99, 23 + n * 3)}{n > 25 ? "+" : ""} unread</motion.span>
      </div>
      <div className="space-y-2">
        <AnimatePresence initial={false}>
          {shown.map((m, i) => (
            <motion.div key={`${n - i}`} layout initial={{ opacity: 0, y: -18, scale: 0.96 }} animate={{ opacity: 1 - i * 0.18, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease }}
              className="flex items-center gap-3 rounded-tile bg-white p-3 shadow-sm">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft text-[12px] font-bold text-accent">{String.fromCharCode(65 + ((n - i) * 7) % 26)}</span>
              <span className="min-w-0 truncate text-[14px] text-ink">{m}</span>
              <span className="ml-auto text-caption text-ink-muted">now</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function MessySheet() {
  const ref = useRef(null);
  const on = useOnScreen(ref);
  const n = useTick(1400, on);
  const rows = [["Linen shirt", "1799", "12", "M/L"], ["dress - summer", "2,499 rs", "?", "S"], ["DENIM JKT", "", "4", "all"], ["jeans wide", "1999", "0", "30,32"]];
  return (
    <div ref={ref} className="h-[300px] overflow-hidden rounded-card border border-border bg-white" role="img" aria-label="A messy product sheet with missing prices and stock">
      <div className="flex items-center gap-2 border-b border-border bg-[#e8f5ec] px-4 py-2.5 text-label font-semibold text-[#1e7e45]"><Table size={16} weight="bold" />products (final) v3.xlsx</div>
      <div className="grid grid-cols-[1.4fr_1fr_.7fr_.8fr] text-[13px]">
        {["Name", "Price", "Stock", "Sizes"].map((h) => <div key={h} className="border-b border-r border-border bg-tile px-3 py-2 font-semibold text-ink-muted">{h}</div>)}
        {rows.map((r, ri) => r.map((c, ci) => {
          const bad = c === "" || c === "?" || c.includes("rs");
          const flash = bad && n % rows.length === ri;
          return (
            <div key={`${ri}${ci}`} className={`truncate border-b border-r border-border px-3 py-2.5 transition-colors duration-500 ${flash ? "bg-[#fde8e8] text-danger" : "text-ink"}`}>{c || "—"}</div>
          );
        }))}
      </div>
      <p className="px-4 py-3 text-caption text-ink-muted">Last edited by 3 people · 2 copies on WhatsApp</p>
    </div>
  );
}

/* ---------- how it works: three animated visuals ---------- */

export function ConnectVisual() {
  const ref = useRef(null);
  const on = useOnScreen(ref);
  const t = useTick(1100, on) % 6;
  const connected = t >= 2;
  return (
    <div ref={ref} className="relative grid h-[340px] place-items-center overflow-hidden rounded-[24px] bg-tile p-6" role="img" aria-label="A Google Sheet connecting to your store">
      <div className="flex w-full max-w-[420px] items-center justify-between gap-3">
        <div className="w-[150px] rounded-card border border-border bg-white p-3 shadow-sm">
          <div className="flex items-center gap-2 text-label font-semibold"><span className="grid h-7 w-7 place-items-center rounded-[8px] bg-[#1e7e45] text-white"><Table size={15} weight="bold" /></span>Sheet</div>
          {[0, 1, 2, 3].map((i) => <motion.div key={i} className="mt-2 h-2 rounded-full bg-tile" animate={{ width: connected ? ["40%", "92%"][i % 2] : "70%" }} transition={{ duration: 0.6, delay: i * 0.08 }} />)}
        </div>
        <div className="relative h-1 flex-1 rounded-full bg-border">
          <motion.div className="absolute inset-y-0 left-0 rounded-full bg-success" animate={{ width: connected ? "100%" : t === 1 ? "45%" : "0%" }} transition={{ duration: 0.7, ease }} />
          {connected && [0, 1, 2].map((i) => (
            <motion.span key={`${t}${i}`} className="absolute top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-success" initial={{ left: "0%", opacity: 0 }} animate={{ left: "100%", opacity: [0, 1, 0] }} transition={{ duration: 1, delay: i * 0.3, ease: "linear" }} />
          ))}
        </div>
        <div className="w-[150px] rounded-card border border-border bg-white p-3 shadow-sm">
          <div className="flex items-center gap-2 text-label font-semibold"><span className="grid h-7 w-7 place-items-center rounded-[8px] bg-ink text-white"><Storefront size={15} weight="bold" /></span>Store</div>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {PRODUCTS.slice(0, 6).map((p, i) => (
              <motion.img key={p.name} src={p.img} alt="" className="aspect-square w-full rounded-[6px] object-cover" animate={{ opacity: connected && t - 2 >= i / 2 ? 1 : 0.1, scale: connected && t - 2 >= i / 2 ? 1 : 0.8 }} transition={{ duration: 0.4 }} />
            ))}
          </div>
        </div>
      </div>
      <motion.div className="absolute bottom-6 flex items-center gap-2 rounded-pill bg-white px-4 py-2 text-label font-semibold shadow-float" animate={{ opacity: connected ? 1 : 0, y: connected ? 0 : 10 }}>
        <span className="grid h-5 w-5 place-items-center rounded-full bg-success text-white"><Check size={12} weight="bold" /></span>
        {t >= 4 ? "382 products live · prices cleaned" : "Connected · reading rows"}
      </motion.div>
    </div>
  );
}

export function BrandVisual() {
  const ref = useRef(null);
  const on = useOnScreen(ref);
  const sub = useTyped("mirastudio", on, 110);
  const colours = ["#111111", "#2563eb", "#e2553f", "#15803d"];
  const c = colours[Math.min(3, Math.floor(sub.length / 3))];
  return (
    <div ref={ref} className="relative h-[340px] overflow-hidden rounded-[24px] bg-tile p-5 sm:p-6" role="img" aria-label="Choosing a store name, colour and a looq subdomain">
      <Browser url={`${sub || "yourname"}.looqstore.com`} className="mx-auto max-w-[440px]">
        <div className="flex items-center justify-between px-4 py-3 text-white transition-colors duration-500" style={{ background: c }}>
          <span className="text-[14px] font-bold">Mira Studio</span><ShoppingBag size={16} />
        </div>
        <div className="grid grid-cols-3 gap-2 p-3">
          {PRODUCTS.slice(0, 3).map((p) => (
            <div key={p.name}><img src={p.img} alt="" className="aspect-[4/5] w-full rounded-[8px] object-cover" /><p className="mt-1 truncate text-[11px] font-semibold">{p.name}</p><p className="text-[11px] text-ink-muted">{p.price}</p></div>
          ))}
        </div>
      </Browser>
      <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-pill bg-white p-1.5 shadow-float">
        {colours.map((x) => <span key={x} className={`h-6 w-6 rounded-full transition-transform ${x === c ? "scale-110 ring-2 ring-ink ring-offset-2" : ""}`} style={{ background: x }} />)}
      </div>
    </div>
  );
}

export function SellVisual() {
  const ref = useRef(null);
  const on = useOnScreen(ref);
  const n = useTick(2200, on);
  const orders = Array.from({ length: Math.min(3, n + 1) }, (_, i) => n - i);
  const names = ["Priya S.", "Aarav K.", "Meera J.", "Rohan P.", "Isha T."];
  return (
    <div ref={ref} className="relative h-[340px] overflow-hidden rounded-[24px] bg-tile p-6" role="img" aria-label="New orders arriving on WhatsApp and being saved to the sheet">
      <div className="mx-auto max-w-[380px] space-y-2.5">
        <AnimatePresence initial={false}>
          {orders.map((k, i) => {
            const p = PRODUCTS[k % PRODUCTS.length];
            return (
              <motion.div key={k} layout initial={{ opacity: 0, y: -30, scale: 0.95 }} animate={{ opacity: 1 - i * 0.22, y: 0, scale: 1 - i * 0.02 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease }}
                className="flex items-center gap-3 rounded-card bg-white p-3 shadow-sm">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#25d366] text-white"><WhatsappLogo size={22} weight="fill" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">New order #{1042 + k}</p>
                  <p className="truncate text-caption text-ink-muted">{p.name} · M × 1 · {p.price} · {names[k % names.length]}</p>
                </div>
                <img src={p.img} alt="" className="h-10 w-10 rounded-[8px] object-cover" />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      <motion.div key={n} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
        className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-pill bg-white px-4 py-2 text-label font-semibold shadow-float">
        <Table size={16} className="text-[#1e7e45]" weight="bold" /> Saved to your Orders tab
      </motion.div>
    </div>
  );
}

/* ---------- order modes ---------- */

export const MODES = [
  { id: "wa", label: "WhatsApp", icon: WhatsappLogo, title: "Orders land in your WhatsApp", text: "Buy now opens WhatsApp with the product, its link, the size and the shopper's address already written. You agree on payment in the chat." },
  { id: "tg", label: "Telegram", icon: TelegramLogo, title: "Or in Telegram", text: "Same order message, sent to your Telegram. Handy if your customers already follow your channel there." },
  { id: "upi", label: "UPI QR", icon: QrCode, title: "Show your UPI QR, if you want", text: "Add your own UPI QR and shoppers can pay right after ordering. No gateway, no fees from us. Skip it and keep taking cash on delivery." },
  { id: "card", label: "Your own gateway", icon: CreditCard, title: "Plug in your own payment provider", text: "Connect your Stripe or Razorpay keys for a full checkout. Money goes straight to you; looq never holds it." },
];

function OrderScreen({ mode }) {
  if (mode === "wa" || mode === "tg") {
    const wa = mode === "wa";
    return (
      <div className="flex h-full flex-col" style={{ background: wa ? "#efeae2" : "#dfe9f3" }}>
        <div className="flex items-center gap-2 px-4 pb-3 pt-10 text-white" style={{ background: wa ? "#075e54" : "#2aabee" }}>
          <span className="grid h-8 w-8 place-items-center rounded-full bg-white/20 text-[13px] font-bold">M</span>
          <div><p className="text-[13px] font-semibold">Mira Studio</p><p className="text-[10px] opacity-80">online</p></div>
        </div>
        <div className="flex-1 space-y-2 p-3 text-[12px]">
          <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className="ml-auto max-w-[88%] rounded-[12px] rounded-tr-[4px] p-2.5 shadow-sm" style={{ background: wa ? "#d9fdd3" : "#e1f3ff" }}>
            <img src={IMG.shirt} alt="" className="mb-2 h-24 w-full rounded-[8px] object-cover" />
            <p className="font-semibold">New order #1042</p>
            <p>Linen shirt · M × 1 · ₹1,799</p>
            <p className="text-[#027eb5] underline">mirastudio.looqstore.com/p/linen-shirt</p>
            <p className="mt-1">Priya Sharma · +91 98xxx xx210</p>
            <p>12 MG Road, Pune 411001</p>
            <p className="mt-1 flex items-center justify-end gap-1 text-[10px] text-ink-muted">10:42 <Check size={11} weight="bold" className="text-[#53bdeb]" /></p>
          </motion.div>
          <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.1 }} className="max-w-[80%] rounded-[12px] rounded-tl-[4px] bg-white p-2.5 shadow-sm">
            Thanks Priya! Pay by UPI or choose cash on delivery. Ships tomorrow.
          </motion.div>
        </div>
        <div className="m-2 flex items-center gap-2 rounded-pill bg-white px-3 py-2 text-[12px] text-ink-muted">Message<span className="ml-auto grid h-7 w-7 place-items-center rounded-full text-white" style={{ background: wa ? "#25d366" : "#2aabee" }}><PaperPlaneRight size={13} weight="fill" /></span></div>
      </div>
    );
  }
  if (mode === "upi") {
    return (
      <div className="flex h-full flex-col items-center px-5 pt-12 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-success text-white"><Check size={24} weight="bold" /></span>
        <p className="mt-3 text-[16px] font-bold">Order sent to Mira Studio</p>
        <p className="mt-1 text-[12px] text-ink-muted">Want to pay now? Scan with any UPI app.</p>
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.3, type: "spring", stiffness: 220, damping: 18 }} className="mt-5 rounded-card border border-border p-3">
          <FakeQr />
        </motion.div>
        <p className="mt-3 text-[13px] font-semibold">₹1,799 · mirastudio@upi</p>
        <p className="mt-4 text-[11px] text-ink-muted">Or pay on delivery. The seller confirms on WhatsApp.</p>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col px-4 pt-11">
      <p className="text-[15px] font-bold">Checkout</p>
      <div className="mt-3 flex items-center gap-3 rounded-tile bg-tile p-2"><img src={IMG.shirt} alt="" className="h-12 w-12 rounded-[8px] object-cover" /><div className="text-[12px]"><p className="font-semibold">Linen shirt · M</p><p className="text-ink-muted">₹1,799</p></div></div>
      {["Name", "Phone", "Address"].map((f, i) => <motion.div key={f} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 * i }} className="mt-2.5 rounded-tile border border-border px-3 py-2.5 text-[12px] text-ink-muted">{f}</motion.div>)}
      <div className="mt-3 rounded-tile border border-ink px-3 py-2.5 text-[12px]"><span className="font-semibold">Card</span> · •••• 4242</div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-auto mb-4 rounded-pill bg-ink py-3 text-center text-[13px] font-semibold text-white">Pay ₹1,799</motion.div>
      <p className="-mt-2 mb-4 text-center text-[10px] text-ink-muted">Paid to Mira Studio through their own provider</p>
    </div>
  );
}

export function FakeQr({ size = 132 }) {
  const cells = useMemo(() => Array.from({ length: 21 * 21 }, (_, i) => ((i * 2654435761) >>> 7) % 3 === 0), []);
  const eye = (r, c) => (r < 7 && c < 7) || (r < 7 && c > 13) || (r > 13 && c < 7);
  return (
    <svg width={size} height={size} viewBox="0 0 21 21" aria-label="UPI QR code (sample)" role="img">
      {cells.map((on, i) => { const r = Math.floor(i / 21), c = i % 21; if (eye(r, c)) return null; return on ? <rect key={i} x={c} y={r} width="1" height="1" fill="#111" /> : null; })}
      {[[0, 0], [0, 14], [14, 0]].map(([r, c]) => <g key={`${r}${c}`}><rect x={c} y={r} width="7" height="7" fill="#111" /><rect x={c + 1} y={r + 1} width="5" height="5" fill="#fff" /><rect x={c + 2} y={r + 2} width="3" height="3" fill="#111" /></g>)}
    </svg>
  );
}

export function OrderModes() {
  const ref = useRef(null);
  const on = useOnScreen(ref);
  const [hover, setHover] = useState(false);
  const [pick, setPick] = useState(null);
  const n = useTick(4800, on && !hover && pick === null);
  const idx = pick ?? n % MODES.length;
  const m = MODES[idx];
  return (
    <div ref={ref} className="grid items-center gap-10 lg:grid-cols-[1fr_auto] lg:gap-16" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div>
        <div role="tablist" aria-label="Ways shoppers can order" className="flex flex-wrap gap-2">
          {MODES.map((x, i) => (
            <button key={x.id} role="tab" aria-selected={i === idx} onClick={() => setPick(i)}
              className={`relative inline-flex h-11 items-center gap-2 rounded-pill px-4 text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${i === idx ? "text-white" : "bg-tile text-ink hover:bg-border"}`}>
              {i === idx && <motion.span layoutId="mode-pill" className="absolute inset-0 rounded-pill bg-ink" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
              <x.icon size={18} weight={i === idx ? "fill" : "regular"} className="relative" /><span className="relative">{x.label}</span>
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={m.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease }} className="mt-8 max-w-[520px]">
            <h3 className="text-[28px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[34px]">{m.title}</h3>
            <p className="mt-3 text-[17px] leading-7 text-ink-muted">{m.text}</p>
          </motion.div>
        </AnimatePresence>
        <div className="mt-8 flex gap-1.5" aria-hidden="true">
          {MODES.map((x, i) => <span key={x.id} className="h-1 w-10 overflow-hidden rounded-full bg-border">{i === idx && <motion.span key={`${idx}${n}`} className="block h-full bg-ink" initial={{ width: pick === null && !hover ? "0%" : "100%" }} animate={{ width: "100%" }} transition={{ duration: pick === null && !hover ? 4.8 : 0, ease: "linear" }} />}</span>)}
        </div>
      </div>
      <Phone label={`Phone showing: ${m.title}`}>
        <AnimatePresence mode="wait">
          <motion.div key={m.id} className="absolute inset-0" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <OrderScreen mode={m.id} />
          </motion.div>
        </AnimatePresence>
      </Phone>
    </div>
  );
}

/* ---------- AI shopping assistant ---------- */

export function AiChat() {
  const ref = useRef(null);
  const on = useOnScreen(ref, "-120px");
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!on) { setStep(0); return undefined; }
    if (reduced) { setStep(4); return undefined; }
    const ts = [setTimeout(() => setStep(1), 300), setTimeout(() => setStep(2), 2300), setTimeout(() => setStep(3), 3300), setTimeout(() => setStep(4), 4300)];
    return () => ts.forEach(clearTimeout);
  }, [on, reduced]);
  const q = useTyped("A breezy outfit for a beach wedding, under ₹4,000", step >= 1, 32);
  return (
    <div ref={ref} className="mx-auto w-full max-w-[460px] rounded-[24px] border border-border bg-white p-4 shadow-[0_30px_80px_-30px_rgba(0,0,0,.25)]" role="img" aria-label="A shopper asks the AI assistant for a beach wedding outfit and gets three products from the store">
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-white"><Sparkle size={16} weight="fill" /></span>
        <p className="text-[14px] font-semibold">Ask Mira Studio</p>
        <span className="ml-auto rounded-pill bg-tile px-2 py-0.5 text-caption text-ink-muted">AI</span>
      </div>
      <div className="min-h-[340px] space-y-3 py-4">
        {step >= 1 && <div className="ml-auto w-fit max-w-[85%] rounded-[16px] rounded-br-[4px] bg-ink px-3.5 py-2.5 text-[14px] text-white">{q}<span className="ml-0.5 inline-block h-4 w-px translate-y-0.5 bg-white/70" style={{ opacity: step === 1 ? 1 : 0 }} /></div>}
        {step === 2 && <div className="flex w-fit gap-1 rounded-[16px] bg-tile px-4 py-3" aria-hidden="true">{[0, 1, 2].map((i) => <motion.span key={i} className="h-2 w-2 rounded-full bg-ink-muted" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.12 }} />)}</div>}
        {step >= 3 && <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="w-fit max-w-[90%] rounded-[16px] rounded-bl-[4px] bg-tile px-3.5 py-2.5 text-[14px]">Here are three light picks, all in stock in your size:</motion.p>}
        {step >= 4 && (
          <div className="grid grid-cols-3 gap-2">
            {[PRODUCTS[1], PRODUCTS[0], PRODUCTS[4]].map((p, i) => (
              <motion.div key={p.name} initial={{ opacity: 0, y: 14, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: i * 0.12, ease }} className="rounded-tile border border-border p-1.5">
                <img src={p.img} alt="" className="aspect-[4/5] w-full rounded-[7px] object-cover" />
                <p className="mt-1 truncate text-[11px] font-semibold">{p.name}</p>
                <p className="text-[11px] text-ink-muted">{p.price}</p>
                <p className="mt-1 rounded-pill bg-ink py-1 text-center text-[10px] font-semibold text-white">Add</p>
              </motion.div>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 rounded-pill border border-border px-3 py-2 text-[13px] text-ink-muted"><ChatCircleDots size={16} />Ask about sizes, gifts, delivery…</div>
    </div>
  );
}

/* ---------- branding playground (interactive) ---------- */

const SWATCHES = ["#111111", "#d6001c", "#e2553f", "#2563eb", "#7c3aed", "#15803d", "#b45309"];
const slug = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "").slice(0, 24) || "yourstore";

export function BrandPlayground() {
  const [name, setName] = useState("Mira Studio");
  const [colour, setColour] = useState("#e2553f");
  const [layout, setLayout] = useState("grid");
  const sub = slug(name);
  return (
    <div className="grid gap-8 lg:grid-cols-[360px_1fr] lg:gap-12">
      <div className="space-y-6 rounded-[24px] border border-border bg-white p-6">
        <div>
          <label htmlFor="pg-name" className="text-label font-semibold">Store name</label>
          <input id="pg-name" value={name} maxLength={32} onChange={(e) => setName(e.target.value)}
            className="mt-2 h-12 w-full rounded-tile border border-border bg-white px-4 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink" />
          <p className="mt-2 flex items-center gap-1.5 text-[13px] text-ink-muted"><Globe size={14} /> Your address: <span className="font-semibold text-ink">{sub}.looqstore.com</span></p>
        </div>
        <fieldset>
          <legend className="text-label font-semibold">Brand colour</legend>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {SWATCHES.map((c) => (
              <button key={c} type="button" onClick={() => setColour(c)} aria-label={`Colour ${c}`} aria-pressed={c === colour}
                className={`h-9 w-9 rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 ${c === colour ? "ring-2 ring-ink ring-offset-2" : ""}`} style={{ background: c }} />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-label font-semibold">Home layout</legend>
          <div className="mt-3 inline-flex rounded-pill bg-tile p-1">
            {[["grid", "Grid"], ["editorial", "Editorial"]].map(([v, l]) => (
              <button key={v} type="button" onClick={() => setLayout(v)} aria-pressed={layout === v}
                className={`relative h-9 rounded-pill px-4 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${layout === v ? "text-white" : "text-ink"}`}>
                {layout === v && <motion.span layoutId="pg-layout" className="absolute inset-0 rounded-pill bg-ink" />}<span className="relative">{l}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <p className="text-caption text-ink-muted">This is a preview. In the admin you also set your logo, footer, pages and social links.</p>
      </div>
      <Browser url={`${sub}.looqstore.com`}>
        <motion.div layout className="flex items-center justify-between px-5 py-3.5 text-white" animate={{ backgroundColor: colour }} transition={{ duration: 0.4 }}>
          <span className="truncate text-[16px] font-bold">{name || "Your store"}</span>
          <span className="flex gap-3"><Storefront size={18} /><ShoppingBag size={18} /></span>
        </motion.div>
        <div className="p-4 sm:p-5">
          <AnimatePresence mode="wait">
            {layout === "grid" ? (
              <motion.div key="grid" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <div className="rounded-card p-5 text-white transition-colors" style={{ background: `linear-gradient(120deg, ${colour}, ${colour}cc)` }}>
                  <p className="text-caption font-bold uppercase tracking-[0.12em] opacity-80">New season</p>
                  <p className="mt-1 text-[22px] font-extrabold leading-tight">Summer edit by {name || "your store"}</p>
                  <span className="mt-3 inline-block rounded-pill bg-white px-3 py-1.5 text-[12px] font-semibold" style={{ color: colour }}>Shop now</span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-3">
                  {PRODUCTS.slice(0, 6).map((p) => (
                    <div key={p.name}><img src={p.img} alt="" className="aspect-[4/5] w-full rounded-[10px] object-cover" /><p className="mt-1.5 truncate text-[12px] font-semibold">{p.name}</p><p className="text-[12px]" style={{ color: colour }}>{p.price}</p></div>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div key="ed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-4 sm:grid-cols-2">
                <img src={IMG.hero} alt="" className="aspect-[4/5] w-full rounded-card object-cover" />
                <div className="flex flex-col justify-center">
                  <p className="text-caption font-bold uppercase tracking-[0.12em]" style={{ color: colour }}>The linen issue</p>
                  <p className="mt-2 text-[26px] font-extrabold leading-tight tracking-[-0.02em]">Made slowly, worn often.</p>
                  <p className="mt-2 text-[13px] text-ink-muted">Hand-finished pieces from {name || "your store"}, made in small batches.</p>
                  <div className="mt-4 grid grid-cols-3 gap-2">{PRODUCTS.slice(0, 3).map((p) => <img key={p.name} src={p.img} alt="" className="aspect-square w-full rounded-[8px] object-cover" />)}</div>
                  <span className="mt-4 w-fit rounded-pill px-4 py-2 text-[12px] font-semibold text-white" style={{ background: colour }}>Explore the edit</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <p className="border-t border-border py-3 text-center text-[11px] text-ink-muted">Powered by looq</p>
      </Browser>
    </div>
  );
}

/* ---------- self-host terminal ---------- */

const CMDS = [
  ["$ ", "git clone looq-store-server && cd looq-store-server"],
  ["$ ", "npm install && npm run build"],
  ["$ ", "DEFAULT_TENANT=mystore node dist/entry/node.js"],
  ["", "✓ looq store API on http://localhost:5100"],
  ["$ ", "npm run dev:storefront   # in looq-store"],
  ["", "✓ storefront on http://localhost:5173"],
];
export function Terminal() {
  const ref = useRef(null);
  const on = useOnScreen(ref, "-80px");
  const n = useTick(650, on);
  const lines = Math.min(CMDS.length, n);
  return (
    <div ref={ref} className="overflow-hidden rounded-[20px] border border-white/10 bg-[#0b0b0b] font-mono text-[13px] leading-6 shadow-2xl sm:text-[14px]" role="img" aria-label="Terminal commands to self-host looq store">
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3" aria-hidden="true"><span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" /><span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" /><span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" /><span className="ml-2 text-[12px] text-white/40">self-host</span></div>
      <div className="min-h-[230px] overflow-x-auto p-5">
        {CMDS.slice(0, lines).map(([p, c], i) => (
          <motion.p key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className={`whitespace-pre ${p ? "text-white" : "text-[#4ade80]"}`}><span className="text-white/40">{p}</span>{c}</motion.p>
        ))}
        {lines < CMDS.length && <span className="inline-block h-4 w-2 translate-y-0.5 animate-pulse bg-white/80" />}
      </div>
    </div>
  );
}
