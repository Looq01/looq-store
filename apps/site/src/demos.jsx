import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ChatCircleDots, Check, CreditCard, Desktop, DeviceMobile, Globe, Heart, Lock, PaperPlaneRight, QrCode, ShoppingBag, Sparkle, Storefront, Table, TelegramLogo, WhatsappLogo,
} from "@phosphor-icons/react";
import { IMG, useMedia } from "./lib";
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

/* Each payment option plays as a short story. PHASES are the moments (ms) the story moves on; STEPS are the three
 * lines on the left, each lit from a phase. The phone and the list share one clock so they always agree. */
const PHASES = { wa: [0, 1100, 1700, 2700, 3500, 4500, 5600], tg: [0, 1100, 1700, 2700, 3500, 4500, 5600], upi: [0, 700, 3300], card: [0, 400, 1100, 1800, 2500, 3300, 4300] };
const STEPS = {
  wa: [["Shopper taps Order on WhatsApp", 1], ["The order lands in your chat, written for you", 2], ["You agree on payment and delivery", 4]],
  tg: [["Shopper taps Order on Telegram", 1], ["The order lands in your chat, written for you", 2], ["You agree on payment and delivery", 4]],
  upi: [["Order confirmed", 0], ["Shopper scans your own UPI QR", 1], ["Money goes straight to your bank", 2]],
  card: [["Shopper fills in the address", 1], ["Pays with card or UPI on your provider", 4], ["Paid to you, never through looq", 6]],
};
const STORY_MS = 7200;

function usePhase(mode, run) {
  const reduced = useReducedMotion();
  const times = PHASES[mode];
  const [p, setP] = useState(reduced ? times.length - 1 : 0);
  useEffect(() => {
    if (reduced) { setP(times.length - 1); return undefined; }
    setP(0);
    if (!run) return undefined;
    const ts = times.slice(1).map((t, i) => setTimeout(() => setP(i + 1), t));
    return () => ts.forEach(clearTimeout);
  }, [mode, run, reduced, times]);
  return p;
}

const Dots = ({ dark }) => (
  <span className="inline-flex gap-1" aria-hidden="true">
    {[0, 1, 2].map((i) => <motion.span key={i} className={`h-1.5 w-1.5 rounded-full ${dark ? "bg-white/80" : "bg-ink-muted"}`} animate={{ y: [0, -3, 0], opacity: [0.5, 1, 0.5] }} transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.14 }} />)}
  </span>
);
const pop = { initial: { opacity: 0, y: 14, scale: 0.92 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { type: "spring", stiffness: 420, damping: 30 } };

function ChatStory({ wa, p }) {
  const brand = wa ? "#075e54" : "#2aabee";
  const mine = wa ? "#d9fdd3" : "#e1f3ff";
  return (
    <div className="relative h-full overflow-hidden">
      {/* 1. the product page with the order button */}
      <motion.div className="absolute inset-0 flex flex-col bg-white px-4 pt-10" animate={{ x: p >= 2 ? "-30%" : "0%", opacity: p >= 2 ? 0 : 1 }} transition={{ duration: 0.45, ease }}>
        <img src={IMG.shirt} alt="" className="h-[210px] w-full rounded-[14px] object-cover" />
        <p className="mt-3 text-[15px] font-bold">Linen shirt</p>
        <p className="text-[13px] text-ink-muted">₹1,799 · in stock</p>
        <div className="mt-3 flex gap-1.5">{["S", "M", "L", "XL"].map((z) => <span key={z} className={`grid h-8 w-9 place-items-center rounded-[8px] border text-[12px] font-semibold ${z === "M" ? "border-ink bg-ink text-white" : "border-border"}`}>{z}</span>)}</div>
        <div className="relative mt-auto mb-5">
          <motion.div animate={{ scale: p === 1 ? 0.95 : 1 }} transition={{ duration: 0.15 }} className="flex items-center justify-center gap-2 rounded-pill py-3 text-[13px] font-semibold text-white" style={{ background: wa ? "#25d366" : "#2aabee" }}>
            {wa ? <WhatsappLogo size={17} weight="fill" /> : <TelegramLogo size={17} weight="fill" />} Order on {wa ? "WhatsApp" : "Telegram"}
          </motion.div>
          {p === 1 && <motion.span className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/60" initial={{ scale: 0.2, opacity: 0.9 }} animate={{ scale: 3, opacity: 0 }} transition={{ duration: 0.6 }} />}
        </div>
      </motion.div>
      {/* 2. the chat */}
      <motion.div className="absolute inset-0 flex flex-col" style={{ background: wa ? "#efeae2" : "#dfe9f3" }} initial={false} animate={{ x: p >= 2 ? "0%" : "100%" }} transition={{ duration: 0.45, ease }}>
        <div className="flex items-center gap-2 px-4 pb-3 pt-10 text-white" style={{ background: brand }}>
          <span className="grid h-8 w-8 place-items-center rounded-full bg-white/20 text-[13px] font-bold">M</span>
          <div><p className="text-[13px] font-semibold">Mira Studio</p><p className="text-[10px] opacity-80">{p === 4 ? "typing…" : "online"}</p></div>
        </div>
        <div className="flex-1 space-y-2 overflow-hidden p-3 text-[12px]">
          {p >= 2 && (
            <motion.div {...pop} className="ml-auto max-w-[88%] rounded-[12px] rounded-tr-[4px] p-2.5 shadow-sm" style={{ background: mine }}>
              <img src={IMG.shirt} alt="" className="mb-2 h-20 w-full rounded-[8px] object-cover" />
              <p className="font-semibold">New order #1042</p>
              <p>Linen shirt · M × 1 · ₹1,799</p>
              <p className="text-[#027eb5] underline">mirastudio.looqstore.com/p/linen-shirt</p>
              <p className="mt-1">Priya Sharma · 12 MG Road, Pune</p>
              <p className="mt-1 flex items-center justify-end gap-0.5 text-[10px] text-ink-muted">10:42
                <motion.span animate={{ color: p >= 3 ? "#53bdeb" : "#8696a0" }} className="inline-flex"><Check size={11} weight="bold" />{p >= 3 && <Check size={11} weight="bold" className="-ml-1.5" />}</motion.span>
              </p>
            </motion.div>
          )}
          {p === 4 && <motion.div {...pop} className="w-fit rounded-[12px] rounded-tl-[4px] bg-white px-3 py-2.5 shadow-sm"><Dots /></motion.div>}
          {p >= 5 && <motion.div {...pop} className="max-w-[80%] rounded-[12px] rounded-tl-[4px] bg-white p-2.5 shadow-sm">Thanks Priya! Pay by UPI or cash on delivery. Ships tomorrow 📦</motion.div>}
          {p >= 6 && (
            <motion.div {...pop} className="ml-auto flex max-w-[80%] items-center gap-2 rounded-[12px] rounded-tr-[4px] p-2.5 shadow-sm" style={{ background: mine }}>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-success text-white"><Check size={14} weight="bold" /></span>
              <span><span className="block font-semibold">Paid ₹1,799 by UPI</span><span className="text-[10px] text-ink-muted">to mirastudio@upi</span></span>
            </motion.div>
          )}
        </div>
        <div className="m-2 flex items-center gap-2 rounded-pill bg-white px-3 py-2 text-[12px] text-ink-muted">Message<span className="ml-auto grid h-7 w-7 place-items-center rounded-full text-white" style={{ background: wa ? "#25d366" : "#2aabee" }}><PaperPlaneRight size={13} weight="fill" /></span></div>
      </motion.div>
    </div>
  );
}

function OrderScreen({ mode, p }) {
  if (mode === "wa" || mode === "tg") return <ChatStory wa={mode === "wa"} p={p} />;
  if (mode === "upi") {
    return (
      <div className="relative flex h-full flex-col items-center px-5 pt-12 text-center">
        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 360, damping: 16 }} className="grid h-12 w-12 place-items-center rounded-full bg-success text-white"><Check size={24} weight="bold" /></motion.span>
        <p className="mt-3 text-[16px] font-bold">Order sent to Mira Studio</p>
        <p className="mt-1 text-[12px] text-ink-muted">Want to pay now? Scan with any UPI app.</p>
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: p >= 1 ? 1 : 0.8, opacity: p >= 1 ? 1 : 0 }} transition={{ type: "spring", stiffness: 220, damping: 18 }} className="relative mt-5 overflow-hidden rounded-card border border-border p-3">
          <FakeQr />
          {p === 1 && <motion.span className="absolute inset-x-2 h-0.5 rounded-full bg-success shadow-[0_0_12px_2px_rgba(34,197,94,.6)]" initial={{ top: "8%" }} animate={{ top: ["8%", "92%", "8%"] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }} />}
        </motion.div>
        <p className="mt-3 text-[13px] font-semibold">₹1,799 · mirastudio@upi</p>
        <p className="mt-4 text-[11px] text-ink-muted">Or pay on delivery. The seller confirms on WhatsApp.</p>
        <AnimatePresence>
          {p >= 2 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 flex flex-col items-center justify-center bg-white/95 backdrop-blur-sm">
              <span className="relative grid h-20 w-20 place-items-center">
                <motion.span className="absolute inset-0 rounded-full bg-success/25" initial={{ scale: 0.6, opacity: 1 }} animate={{ scale: 1.8, opacity: 0 }} transition={{ duration: 1.2, repeat: Infinity }} />
                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 14 }} className="grid h-16 w-16 place-items-center rounded-full bg-success text-white"><Check size={32} weight="bold" /></motion.span>
              </span>
              <p className="mt-4 text-[18px] font-extrabold">Paid ₹1,799</p>
              <p className="mt-1 text-[12px] text-ink-muted">Straight to Mira Studio's bank</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }
  const fields = [["Name", "Priya Sharma", 1], ["Phone", "+91 98xxx xx210", 2], ["Address", "12 MG Road, Pune 411001", 3]];
  return (
    <div className="relative flex h-full flex-col px-4 pt-11">
      <p className="text-[15px] font-bold">Checkout</p>
      <div className="mt-3 flex items-center gap-3 rounded-tile bg-tile p-2"><img src={IMG.shirt} alt="" className="h-12 w-12 rounded-[8px] object-cover" /><div className="text-[12px]"><p className="font-semibold">Linen shirt · M</p><p className="text-ink-muted">₹1,799</p></div></div>
      {fields.map(([f, v, at]) => (
        <div key={f} className={`mt-2.5 rounded-tile border px-3 py-1.5 text-[12px] transition-colors ${p === at ? "border-ink" : "border-border"}`}>
          <span className="block text-[10px] text-ink-muted">{f}</span>
          <span className="block h-4">{p >= at ? <motion.span initial={{ clipPath: "inset(0 100% 0 0)" }} animate={{ clipPath: "inset(0 0% 0 0)" }} transition={{ duration: 0.5, ease: "linear" }} className="inline-block">{v}</motion.span> : null}</span>
        </div>
      ))}
      <div className={`mt-3 rounded-tile border px-3 py-2.5 text-[12px] transition-colors ${p >= 4 ? "border-ink" : "border-border text-ink-muted"}`}><span className="font-semibold">UPI / Card</span> · your Razorpay</div>
      <motion.div animate={{ scale: p === 5 ? 0.96 : 1 }} className="mt-auto mb-4 flex h-11 items-center justify-center gap-2 rounded-pill bg-ink text-[13px] font-semibold text-white">
        {p === 5 ? <motion.span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white" animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: "linear" }} /> : "Pay ₹1,799"}
      </motion.div>
      <p className="-mt-2 mb-4 text-center text-[10px] text-ink-muted">Paid to Mira Studio through their own provider</p>
      <AnimatePresence>
        {p >= 6 && (
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="absolute inset-x-3 bottom-3 rounded-[18px] bg-white p-4 text-center shadow-[0_-10px_40px_-10px_rgba(0,0,0,.25)]">
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.1 }} className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-success text-white"><Check size={24} weight="bold" /></motion.span>
            <p className="mt-2 text-[15px] font-extrabold">Payment successful</p>
            <p className="text-[11px] text-ink-muted">Order #1042 · Mira Studio will ship it tomorrow</p>
          </motion.div>
        )}
      </AnimatePresence>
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
  const n = useTick(STORY_MS, on && !hover && pick === null);
  const idx = pick ?? n % MODES.length;
  const m = MODES[idx];
  const [replay, setReplay] = useState(0);
  const p = usePhase(m.id, on ? `${idx}-${n}-${replay}` : false);
  const choose = (i) => { setPick(i); setReplay((r) => r + 1); };
  return (
    <div ref={ref} className="grid items-center gap-10 lg:grid-cols-[1fr_auto] lg:gap-16" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div>
        <div role="tablist" aria-label="Ways shoppers can order" className="flex flex-wrap gap-2">
          {MODES.map((x, i) => (
            <button key={x.id} role="tab" aria-selected={i === idx} onClick={() => choose(i)}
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
            <ol className="mt-6 space-y-2.5">
              {STEPS[m.id].map(([t, at], i) => {
                const done = p >= at;
                return (
                  <li key={t} className="flex items-center gap-3">
                    <span className={`relative grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[12px] font-bold transition-colors duration-300 ${done ? "border-success bg-success text-white" : "border-border bg-white text-ink-muted"}`}>
                      {done ? <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 20 }}><Check size={14} weight="bold" /></motion.span> : i + 1}
                    </span>
                    <span className={`text-[15px] transition-colors duration-300 ${done ? "font-semibold text-ink" : "text-ink-muted"}`}>{t}</span>
                  </li>
                );
              })}
            </ol>
          </motion.div>
        </AnimatePresence>
        <div className="mt-8 flex gap-1.5" aria-hidden="true">
          {MODES.map((x, i) => <span key={x.id} className="h-1 w-10 overflow-hidden rounded-full bg-border">{i === idx && <motion.span key={`${idx}${n}`} className="block h-full bg-ink" initial={{ width: pick === null && !hover ? "0%" : "100%" }} animate={{ width: "100%" }} transition={{ duration: pick === null && !hover ? STORY_MS / 1000 : 0, ease: "linear" }} />}</span>)}
        </div>
      </div>
      <Phone label={`Phone showing: ${m.title}`}>
        <AnimatePresence mode="wait">
          <motion.div key={m.id} className="absolute inset-0" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <OrderScreen mode={m.id} p={p} />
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

/* The same eight looks, backgrounds, fonts and corners the admin offers (apps/admin/src/lib/storefront.js). */
const BGS = {
  white: { bg: "#ffffff", surface: "#ffffff", tile: "#f4f4f5", ink: "#111111", muted: "#6b7280", border: "#ececec" },
  warm: { bg: "#faf6f0", surface: "#fffdf9", tile: "#f1ebe1", ink: "#1c1917", muted: "#78716c", border: "#ebe3d6" },
  cool: { bg: "#f2f6fa", surface: "#ffffff", tile: "#e4ebf3", ink: "#0f172a", muted: "#64748b", border: "#dde5ee" },
  blush: { bg: "#fdf5f4", surface: "#fffafa", tile: "#f7e6e3", ink: "#1f1315", muted: "#7c6468", border: "#f0dedb" },
  sage: { bg: "#f5f7f2", surface: "#fbfcf9", tile: "#e5eadc", ink: "#14190f", muted: "#66705c", border: "#e1e6d8" },
  night: { bg: "#111113", surface: "#18181b", tile: "#232327", ink: "#f5f5f5", muted: "#a1a1aa", border: "#2a2a2e" },
};
const FONTS = {
  inter: { family: "Inter, system-ui, sans-serif", weight: 800, track: "-0.02em" },
  "serif-sans": { family: "Georgia, 'Times New Roman', serif", weight: 600, track: "-0.01em" },
  rounded: { family: "ui-rounded, 'Nunito', 'Trebuchet MS', system-ui, sans-serif", weight: 800, track: "-0.01em" },
  elegant: { family: "Didot, 'Bodoni MT', 'Bodoni 72', 'Playfair Display', Georgia, serif", weight: 500, track: "0" },
  bold: { family: "'Arial Black', Impact, system-ui, sans-serif", weight: 900, track: "-0.02em" },
};
const CORNERS = { sharp: { card: 2, btn: 2 }, soft: { card: 12, btn: 10 }, round: { card: 20, btn: 999 } };
const LOOKS = [
  { id: "clean", label: "Clean", note: "Simple and bright", accent: "#111111", bg: "white", font: "inter", corners: "soft" },
  { id: "boutique", label: "Boutique", note: "Warm and classic", accent: "#b45309", bg: "warm", font: "serif-sans", corners: "soft" },
  { id: "festive", label: "Festive", note: "Ethnic and wedding wear", accent: "#be185d", bg: "blush", font: "elegant", corners: "round" },
  { id: "fresh", label: "Fresh", note: "Natural and friendly", accent: "#15803d", bg: "sage", font: "rounded", corners: "round" },
  { id: "bold", label: "Bold", note: "Loud sale energy", accent: "#d6001c", bg: "white", font: "bold", corners: "sharp" },
  { id: "editorial", label: "Editorial", note: "Like a magazine", accent: "#111111", bg: "white", font: "elegant", corners: "sharp" },
  { id: "coastal", label: "Coastal", note: "Calm and cool", accent: "#1d4ed8", bg: "cool", font: "inter", corners: "round" },
  { id: "night", label: "Night", note: "Dark and premium", accent: "#7c3aed", bg: "night", font: "inter", corners: "soft" },
];
const SWATCHES = ["#111111", "#d6001c", "#be185d", "#e2553f", "#b45309", "#15803d", "#1d4ed8", "#7c3aed"];
const slug = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "").slice(0, 24) || "yourstore";
const CATS = [["Dresses", IMG.dress], ["Shirts", IMG.shirt], ["Jackets", IMG.jacket], ["Shoes", IMG.sneakers]];

function LookCard({ look, on, onPick }) {
  const c = BGS[look.bg]; const f = FONTS[look.font]; const r = CORNERS[look.corners];
  return (
    <button type="button" onClick={onPick} aria-pressed={on} title={look.note}
      className={`group rounded-[14px] border p-1.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${on ? "border-ink ring-1 ring-ink" : "border-border hover:border-ink/40"}`}>
      <span className="block overflow-hidden rounded-[9px] border" style={{ background: c.bg, borderColor: c.border }} aria-hidden="true">
        <span className="block h-1.5" style={{ background: look.accent }} />
        <span className="flex items-end justify-between px-2 pb-2 pt-1.5">
          <span className="text-[17px] leading-none" style={{ fontFamily: f.family, fontWeight: f.weight, color: c.ink }}>Aa</span>
          <span className="h-3.5 w-7" style={{ background: look.accent, borderRadius: Math.min(r.btn, 7) }} />
        </span>
      </span>
      <span className="mt-1.5 block px-0.5 pb-0.5 text-[12px] font-semibold leading-4 text-ink">{look.label}</span>
    </button>
  );
}

/** A small but faithful storefront: announcement, nav, hero, categories, products. `phone` stacks it narrow. */
function MiniStore({ name, look, accent, layout, phone }) {
  const c = BGS[look.bg]; const f = FONTS[look.font]; const r = CORNERS[look.corners];
  const H = { fontFamily: f.family, fontWeight: f.weight, letterSpacing: f.track };
  const store = name.trim() || "Your store";
  const tr = { transition: "background-color .45s ease, color .45s ease, border-color .45s ease, border-radius .35s ease" };
  const items = PRODUCTS.slice(0, phone ? 4 : 6);
  return (
    <div style={{ background: c.bg, color: c.ink, ...tr }} className="text-left">
      <p className="px-3 py-1.5 text-center text-[11px] font-semibold text-white" style={{ background: accent, ...tr }}>Free shipping on orders over ₹1,999</p>
      <div className="flex items-center gap-3 border-b px-4 py-3" style={{ background: c.surface, borderColor: c.border, ...tr }}>
        <span className="grid h-7 w-7 shrink-0 place-items-center text-[13px] font-bold text-white" style={{ background: accent, borderRadius: r.btn === 999 ? 999 : r.card / 1.5 + 2, ...tr }}>{store[0].toUpperCase()}</span>
        <span className="min-w-0 truncate text-[16px]" style={H}>{store}</span>
        {!phone && <span className="ml-4 hidden gap-4 text-[12px] md:flex" style={{ color: c.muted }}><span>New in</span><span>Women</span><span>Men</span><span style={{ color: accent }}>Sale</span></span>}
        <span className="ml-auto flex gap-3" style={{ color: c.ink }}><Heart size={17} /><ShoppingBag size={17} /></span>
      </div>
      <div className={phone ? "p-3" : "p-4 sm:p-5"}>
        <AnimatePresence mode="wait" initial={false}>
          {layout === "grid" ? (
            <motion.div key="grid" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}
              className="relative overflow-hidden" style={{ borderRadius: r.card, ...tr }}>
              <img src={IMG.hero} alt="" className={`w-full object-cover ${phone ? "h-[200px]" : "h-[230px]"}`} style={{ objectPosition: "center 30%" }} />
              <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/30 to-transparent" />
              <div className="absolute inset-0 flex flex-col justify-center p-5 text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-85">New season</p>
                <p className={`mt-1 max-w-[16ch] leading-[1.05] ${phone ? "text-[22px]" : "text-[28px]"}`} style={H}>Summer edit by {store}</p>
                <span className="mt-3 w-fit px-4 py-2 text-[12px] font-semibold text-white" style={{ background: accent, borderRadius: r.btn, ...tr }}>Shop now</span>
              </div>
            </motion.div>
          ) : (
            <motion.div key="ed" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}
              className={`grid items-center gap-4 ${phone ? "" : "grid-cols-2"}`}>
              <img src={IMG.hero} alt="" className={`w-full object-cover ${phone ? "h-[180px]" : "h-[240px]"}`} style={{ borderRadius: r.card, objectPosition: "center 30%", ...tr }} />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: accent }}>The linen issue</p>
                <p className={`mt-1.5 leading-[1.08] ${phone ? "text-[22px]" : "text-[28px]"}`} style={H}>Made slowly, worn often.</p>
                <p className="mt-2 text-[12px] leading-5" style={{ color: c.muted }}>Hand-finished pieces from {store}, made in small batches.</p>
                <span className="mt-3 inline-block px-4 py-2 text-[12px] font-semibold text-white" style={{ background: accent, borderRadius: r.btn, ...tr }}>Explore the edit</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <p className="mt-5 text-[15px]" style={H}>Shop by category</p>
        <div className="mt-2.5 flex gap-3">
          {CATS.map(([l, src]) => (
            <span key={l} className="flex flex-col items-center gap-1">
              <img src={src} alt="" className={`${phone ? "h-12 w-12" : "h-14 w-14"} rounded-full border object-cover`} style={{ borderColor: c.border, ...tr }} />
              <span className="text-[10px]" style={{ color: c.muted }}>{l}</span>
            </span>
          ))}
        </div>
        <div className="mt-4 flex items-baseline justify-between"><p className="text-[15px]" style={H}>New arrivals</p><span className="text-[11px] font-semibold" style={{ color: accent }}>View all →</span></div>
        <div className={`mt-2.5 grid gap-3 ${phone ? "grid-cols-2" : "grid-cols-3"}`}>
          {items.map((p, i) => (
            <div key={p.name}>
              <div className="relative overflow-hidden" style={{ borderRadius: r.card, background: c.tile, ...tr }}>
                <img src={p.img} alt="" className="aspect-[4/5] w-full object-cover" />
                {i === 0 && <span className="absolute left-2 top-2 px-2 py-0.5 text-[9px] font-bold uppercase text-white" style={{ background: accent, borderRadius: r.btn, ...tr }}>New</span>}
                {i === 2 && <span className="absolute left-2 top-2 px-2 py-0.5 text-[9px] font-bold uppercase text-white" style={{ background: accent, borderRadius: r.btn, ...tr }}>20% off</span>}
                <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-white/90 text-[#111]"><Heart size={12} /></span>
              </div>
              <p className="mt-1.5 truncate text-[12px] font-semibold">{p.name}</p>
              <p className="text-[12px]" style={{ color: c.muted }}>{p.price}</p>
            </div>
          ))}
        </div>
      </div>
      <p className="border-t py-2.5 text-center text-[10px]" style={{ borderColor: c.border, color: c.muted, ...tr }}>Powered by looq</p>
    </div>
  );
}

function Seg({ value, onChange, options, id }) {
  return (
    <div className="inline-flex rounded-pill bg-tile p-1">
      {options.map(([v, l, Icon]) => (
        <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={value === v}
          className={`relative inline-flex h-8 items-center gap-1.5 rounded-pill px-3.5 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${value === v ? "text-white" : "text-ink"}`}>
          {value === v && <motion.span layoutId={id} className="absolute inset-0 rounded-pill bg-ink" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
          {Icon && <Icon size={14} className="relative" />}<span className="relative">{l}</span>
        </button>
      ))}
    </div>
  );
}

export function BrandPlayground() {
  const [name, setName] = useState("Mira Studio");
  const [lookId, setLookId] = useState("festive");
  const look = LOOKS.find((l) => l.id === lookId);
  const [accent, setAccent] = useState(look.accent);
  const [layout, setLayout] = useState("grid");
  const [device, setDevice] = useState("desktop");
  const wide = useMedia("(min-width: 1024px)");
  const phone = !wide || device === "phone";
  const sub = slug(name);
  const pick = (l) => { setLookId(l.id); setAccent(l.accent); };
  const custom = !SWATCHES.includes(accent.toLowerCase());
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[380px_1fr] lg:gap-12">
      <div className="space-y-6 rounded-[24px] border border-border bg-white p-5 sm:p-6 lg:sticky lg:top-24">
        <div>
          <label htmlFor="pg-name" className="text-label font-semibold">Store name</label>
          <input id="pg-name" value={name} maxLength={32} onChange={(e) => setName(e.target.value)} placeholder="Your store"
            className="mt-2 h-12 w-full rounded-tile border border-border bg-white px-4 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink" />
          <p className="mt-2 flex min-w-0 items-center gap-1.5 text-[13px] text-ink-muted"><Globe size={14} className="shrink-0" /> <span className="truncate">Your address: <span className="font-semibold text-ink">{sub}.looqstore.com</span></span></p>
        </div>
        <fieldset>
          <legend className="text-label font-semibold">Pick a look</legend>
          <div className="mt-3 grid grid-cols-4 gap-2">{LOOKS.map((l) => <LookCard key={l.id} look={l} on={l.id === lookId} onPick={() => pick(l)} />)}</div>
          <p className="mt-2.5 text-[13px] text-ink-muted" aria-live="polite"><span className="font-semibold text-ink">{look.label}:</span> {look.note.toLowerCase()}.</p>
        </fieldset>
        <fieldset>
          <legend className="text-label font-semibold">Brand colour</legend>
          <div className="mt-3 flex flex-wrap items-center gap-[7px]">
            {SWATCHES.map((c) => (
              <button key={c} type="button" onClick={() => setAccent(c)} aria-label={`Colour ${c}`} aria-pressed={c === accent.toLowerCase()}
                className={`grid h-7 w-7 place-items-center rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 ${c === accent.toLowerCase() ? "ring-2 ring-ink ring-offset-2" : ""}`} style={{ background: c }}>
                {c === accent.toLowerCase() && <Check size={14} weight="bold" className="text-white" />}
              </button>
            ))}
            <label className={`relative grid h-7 w-7 cursor-pointer place-items-center rounded-full transition-transform hover:scale-110 ${custom ? "ring-2 ring-ink ring-offset-2" : ""}`}
              style={{ background: custom ? accent : "conic-gradient(#f43f5e,#f59e0b,#22c55e,#06b6d4,#6366f1,#d946ef,#f43f5e)" }} title="Any colour">
              <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Pick any colour" />
              {custom && <Check size={14} weight="bold" className="text-white" />}
            </label>
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-x-6 gap-y-4">
          <fieldset><legend className="text-label font-semibold">Home page</legend><div className="mt-2"><Seg id="pg-layout" value={layout} onChange={setLayout} options={[["grid", "Banner"], ["editorial", "Editorial"]]} /></div></fieldset>
          {wide && <fieldset><legend className="text-label font-semibold">Preview on</legend><div className="mt-2"><Seg id="pg-device" value={device} onChange={setDevice} options={[["desktop", "Desktop", Desktop], ["phone", "Phone", DeviceMobile]]} /></div></fieldset>}
        </div>
        <p className="border-t border-border pt-4 text-caption text-ink-muted">The same controls are in your admin, plus your logo, pages, footer and social links. Changes go live the moment you save.</p>
      </div>
      <div className="min-w-0">
        <AnimatePresence mode="wait" initial={false}>
          {phone ? (
            <motion.div key="phone" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.25 }}
              className="mx-auto w-full max-w-[340px] rounded-[44px] bg-[#111] p-[10px] shadow-[0_30px_80px_-30px_rgba(0,0,0,.45)]">
              <div className="relative overflow-hidden rounded-[34px] bg-white">
                <div className="flex items-center justify-between bg-white px-6 pb-1 pt-2.5 text-[11px] font-semibold text-[#111]" aria-hidden="true"><span>9:41</span><span className="h-[18px] w-[86px] rounded-full bg-[#111]" /><span>5G</span></div>
                <div className="h-[600px] overflow-y-auto overscroll-contain [scrollbar-width:none]"><MiniStore name={name} look={look} accent={accent} layout={layout} phone /></div>
              </div>
            </motion.div>
          ) : (
            <motion.div key="desk" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.25 }}>
              <Browser url={`${sub}.looqstore.com`}><MiniStore name={name} look={look} accent={accent} layout={layout} /></Browser>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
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
