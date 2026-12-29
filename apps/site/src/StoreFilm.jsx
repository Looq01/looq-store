import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";
import { Check, Checks, Lock, Pause, Play, SpeakerHigh, SpeakerSlash, Table, Storefront, ChatCircleDots, Package, ShoppingBag, QrCode, PaperPlaneRight, Globe } from "@phosphor-icons/react";
import { IMG, useMedia } from "./lib";

/*
 * looq store, told as a short animated film (not a video file): one clock drives every scene, so it plays,
 * pauses and scrubs like a video.
 * Hook (DMs pile up) -> the messy sheet -> connect it -> set up name, logo, colour and a looq subdomain ->
 * the full website on that subdomain -> a shopper taps Buy now and adds an address -> WhatsApp opens with the
 * product, link and address (Telegram on alternate loops); payment is between seller and buyer, with the
 * seller's UPI QR if they added one -> the order is saved back to the sheet.
 * Sound is synthesised with Web Audio and stays off until the viewer turns it on.
 */

const SCENES = [
  { id: "hook", d: 3.8, cap: "" },
  { id: "problem", d: 4.2, cap: "Orders get lost in chats. Prices come in five formats." },
  { id: "connect", d: 4.8, cap: "Connect your Google Sheet once. looq reads and cleans every row." },
  { id: "setup", d: 4.6, cap: "Add your name, logo and colour, and pick your looq subdomain." },
  { id: "site", d: 4.6, cap: "Shoppers get a real website, on your own subdomain." },
  { id: "order", d: 4.6, cap: "They tap Buy now and add an address. No payment gateway needed." },
  { id: "chat", d: 5.4, cap: "" },
  { id: "sheet", d: 3.8, cap: "Every order is saved back to your Google Sheet." },
  { id: "end", d: 2.8, cap: "" },
];
let acc = 0;
for (const s of SCENES) { s.start = acc; acc += s.d; }
const TOTAL = acc;
const at = (id) => SCENES.find((s) => s.id === id).start;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const eo = (x) => 1 - Math.pow(1 - x, 3);
const back = (x) => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const lerp = (a, b, x) => a + (b - a) * x;
const typed = (str, lt, a, b) => str.slice(0, Math.round(str.length * seg(lt, a, b)));
const fmt = (s) => `0:${String(Math.floor(s)).padStart(2, "0")}`;

const BRAND = "#e2553f"; // the colour the seller picks in the setup scene
const DOMAIN = "mirastudio.looqstore.com"; // every store gets a looq subdomain; own domains only when self-hosting

/* ---------- clock ---------- */
function useFilmClock(playing) {
  const [t, setT] = useState(0);
  const [cycle, setCycle] = useState(0);
  const tRef = useRef(0);
  useEffect(() => {
    if (!playing) return undefined;
    let raf; let last = performance.now(); let since = 0;
    const loop = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      let nt = tRef.current + dt;
      if (nt >= TOTAL) { nt -= TOTAL; setCycle((c) => c + 1); }
      tRef.current = nt; since += dt;
      if (since >= 1 / 40) { since = 0; setT(nt); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  const seek = useCallback((v) => { tRef.current = v; setT(v); }, []);
  return { t, cycle, seek };
}

/* ---------- sound ---------- */
function createSound() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC();
  const master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
  const tone = (f, dur, { type = "sine", vol = 0.15, slide = 0, delay = 0 } = {}) => {
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + 0.03);
  };
  const noise = (dur, { vol = 0.08, from = 400, to = 4000 } = {}) => {
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = b;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.2;
    const t0 = ctx.currentTime; f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f).connect(g).connect(master); s.start();
  };
  const fx = {
    pop: () => tone(620, 0.13, { slide: 1.7, vol: 0.1 }),
    click: () => { tone(2200, 0.025, { type: "square", vol: 0.035 }); tone(700, 0.06, { vol: 0.1 }); },
    tap: () => tone(320, 0.07, { slide: 0.6, vol: 0.12 }),
    blip: () => tone(1100 + Math.random() * 500, 0.045, { vol: 0.03 }),
    buzz: () => tone(150, 0.09, { type: "sawtooth", vol: 0.035 }),
    whoosh: () => noise(0.42),
    hit: () => { noise(0.25, { vol: 0.12, from: 3000, to: 300 }); tone(90, 0.35, { slide: 0.5, vol: 0.25 }); },
    ding: () => { tone(1318, 0.5, { vol: 0.1 }); tone(1760, 0.7, { vol: 0.08, delay: 0.12 }); },
    chime: () => { tone(880, 0.18, { vol: 0.09 }); tone(1320, 0.3, { vol: 0.08, delay: 0.1 }); },
    kick: () => tone(110, 0.2, { slide: 0.45, vol: 0.2 }),
    pluck: (f) => tone(f, 0.32, { type: "triangle", vol: 0.035 }),
  };
  return { ctx, fx, close: () => ctx.close() };
}

const every = (from, to, step, fx, base = 0) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => ({ t: base + from + i * step, fx }));
const CUES = [
  ...every(0.1, 1.9, 0.16, "buzz"),
  { t: 2.05, fx: "hit" },
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: 2.3 + i * 0.16, fx: "pop" })),
  ...SCENES.slice(1).map((s) => ({ t: s.start, fx: "whoosh" })),
  ...[1.0, 1.6, 2.2].map((x) => ({ t: at("problem") + x, fx: "blip" })),
  { t: at("connect") + 1.3, fx: "click" },
  ...every(2.0, 3.4, 0.2, "blip", at("connect")),
  ...[3.4, 3.9, 4.4].map((x) => ({ t: at("connect") + x, fx: "pop" })),
  ...every(0.2, 1.0, 0.12, "blip", at("setup")),
  { t: at("setup") + 1.1, fx: "pop" }, { t: at("setup") + 1.5, fx: "click" },
  ...every(1.9, 2.7, 0.12, "blip", at("setup")),
  { t: at("setup") + 3.0, fx: "pop" }, { t: at("setup") + 3.4, fx: "ding" },
  ...[0.6, 0.8, 1.0, 1.2].map((x) => ({ t: at("site") + x, fx: "pop" })),
  { t: at("site") + 3.9, fx: "click" },
  ...[0.6, 1.2].map((x) => ({ t: at("order") + x, fx: "tap" })),
  ...every(1.8, 3.0, 0.15, "blip", at("order")),
  { t: at("order") + 3.8, fx: "tap" },
  { t: at("chat") + 0.8, fx: "tap" }, { t: at("chat") + 1.0, fx: "whoosh" },
  { t: at("chat") + 2.9, fx: "chime" },
  { t: at("sheet") + 0.6, fx: "pop" },
  { t: at("end") + 0.3, fx: "ding" },
];
const CHORDS = [[220, 277, 330, 415], [196, 247, 294, 370], [175, 220, 262, 330], [196, 247, 294, 392]];

/* ---------- building blocks (canvas px) ---------- */
const box = (x, y, extra = {}) => ({ position: "absolute", left: x, top: y, ...extra });

function Phone({ x, y, scale = 1, children, w = 230, h = 424, style }) {
  return (
    <div style={box(x, y, { width: w, height: h, transform: `scale(${scale})`, transformOrigin: "center", ...style })} className="overflow-hidden rounded-[36px] border-[7px] border-[#1d1d1f] bg-white shadow-[0_30px_80px_rgba(0,0,0,.45)]">
      <div className="absolute left-1/2 top-1.5 z-20 h-4 w-20 -translate-x-1/2 rounded-full bg-[#1d1d1f]" />
      {children}
    </div>
  );
}

function Cursor({ x, y, press = 0 }) {
  return (
    <div style={box(x, y, { transform: `scale(${1 - press * 0.18})`, transformOrigin: "top left" })} className="z-30">
      <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true"><path d="M2 2 L2 24 L8 18.5 L12.5 28 L16.5 26 L12 16.8 L20 16.5 Z" fill="#fff" stroke="#111" strokeWidth="1.8" strokeLinejoin="round" /></svg>
    </div>
  );
}

function Tap({ x, y, p }) {
  if (p <= 0 || p >= 1) return null;
  return <div style={box(x - 22, y - 22, { width: 44, height: 44, opacity: 1 - p, transform: `scale(${0.4 + p * 1.2})` })} className="z-30 rounded-full border-2 border-white bg-white/40 shadow-[0_0_0_2px_rgba(0,0,0,.25)]" />;
}

function SheetCard({ x, y, w, title, children }) {
  return (
    <div style={box(x, y, { width: w })} className="overflow-hidden rounded-[14px] bg-white shadow-[0_24px_60px_rgba(0,0,0,.35)]">
      <div className="flex items-center gap-2 bg-[#188038] px-3 py-2 text-[13px] font-semibold text-white"><Table size={16} weight="fill" /> {title}</div>
      {children}
    </div>
  );
}

function UrlBar({ url, small }) {
  return (
    <div className={`flex items-center gap-1.5 rounded-full bg-[#f1f1f1] text-ink-muted ${small ? "px-2 py-0.5 text-[10px]" : "px-3 py-1 text-[12px]"}`}>
      <Lock size={small ? 9 : 11} weight="bold" className="text-[#1f8a4c]" /> {url}
    </div>
  );
}

function Logo({ size = 28, p = 1 }) {
  return <span className="grid shrink-0 place-items-center rounded-full font-black text-white" style={{ width: size, height: size, background: BRAND, fontSize: size * 0.48, transform: `scale(${back(p)})`, opacity: p }}>M</span>;
}

// decorative QR: three finder squares and a fixed pattern
function FakeQr({ size = 78 }) {
  const n = 21; const c = size / n; const cells = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const finder = (i < 7 && j < 7) || (i < 7 && j >= n - 7) || (i >= n - 7 && j < 7);
    if (!finder && (i * 7 + j * 13 + i * j) % 5 < 2) cells.push(<rect key={`${i}-${j}`} x={j * c} y={i * c} width={c} height={c} />);
  }
  const F = ({ x, y }) => <g transform={`translate(${x * c},${y * c})`}><rect width={7 * c} height={7 * c} /><rect x={c} y={c} width={5 * c} height={5 * c} fill="#fff" /><rect x={2 * c} y={2 * c} width={3 * c} height={3 * c} /></g>;
  return <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="#111" aria-hidden="true">{cells}<F x={0} y={0} /><F x={n - 7} y={0} /><F x={0} y={n - 7} /></svg>;
}

const PRODUCTS = [
  { src: IMG.shirt, name: "Linen shirt", price: "₹1,799" },
  { src: IMG.dress, name: "Summer dress", price: "₹1,899" },
  { src: IMG.jacket, name: "Denim jacket", price: "₹2,499" },
  { src: IMG.sneakers, name: "Court sneakers", price: "₹3,199" },
  { src: IMG.coat, name: "Wool overcoat", price: "₹5,999" },
  { src: IMG.tee, name: "Everyday tee", price: "₹799" },
  { src: IMG.jeans, name: "Straight jeans", price: "₹2,199" },
  { src: IMG.hero, name: "Weekend set", price: "₹3,499" },
];

/* ---------- scenes: each gets lt (seconds into the scene) ---------- */
const DMS = ["price?", "size M available?", "pls reply", "still in stock?", "do you ship to Pune?", "COD?", "price pls", "is this sold?", "hello??", "available in black?", "what's the cost", "reply fast pls"];
function Hook({ lt, W, H, portrait }) {
  const cut = lt >= 2.05;
  const flash = seg(lt, 1.95, 2.05) * (1 - seg(lt, 2.05, 2.4));
  const count = Math.round(lerp(1, 99, eo(seg(lt, 0, 1.85))));
  const shake = !cut ? Math.sin(lt * 70) * (2 + seg(lt, 0, 1.9) * 3) : 0;
  const shown = Math.min(DMS.length, Math.floor(lt / 0.16) + 1);
  const words = ["What", "if", "your", "Google", "Sheet", "was", "your", "store?"];
  const ph = { x: portrait ? W / 2 - 115 : W * 0.56, y: portrait ? 150 : 40 };
  return (
    <div className="absolute inset-0">
      {!cut && (
        <>
          <div style={box(portrait ? 0 : W * 0.06, portrait ? 26 : H * 0.3, { width: portrait ? W : W * 0.46 })} className={portrait ? "text-center" : ""}>
            <p className={`font-black leading-none tracking-tight text-white tabular-nums ${portrait ? "text-[52px]" : "text-[76px]"}`}>{count === 99 ? "99+" : count} {count === 1 ? "DM" : "DMs"}.</p>
            <p className={`mt-2 font-extrabold tracking-tight text-accent ${portrait ? "text-[26px]" : "text-[36px]"}`} style={{ opacity: seg(lt, 0.8, 1.1), transform: `translateY(${(1 - eo(seg(lt, 0.8, 1.1))) * 14}px)` }}>0 orders tracked.</p>
          </div>
          <Phone x={ph.x} y={ph.y} style={{ transform: `translateX(${shake}px) rotate(${shake * 0.4}deg)` }}>
            <div className="h-full bg-[#111] px-2 pt-8">
              <p className="mb-2 text-center text-[30px] font-light text-white/90">9:41</p>
              <div className="space-y-1.5">
                {DMS.slice(0, shown).slice(-7).reverse().map((m, i) => (
                  <div key={m} className="flex items-center gap-2 rounded-2xl bg-white/90 px-2.5 py-2" style={{ opacity: 1 - i * 0.1 }}>
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-gradient-to-br from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white"><ChatCircleDots size={14} weight="fill" /></span>
                    <div className="min-w-0"><p className="text-[10px] font-semibold text-ink">New message</p><p className="truncate text-[11px] text-ink-muted">{m}</p></div>
                  </div>
                ))}
              </div>
            </div>
          </Phone>
        </>
      )}
      {cut && (
        <div className="absolute inset-0 grid place-items-center px-6 text-center">
          <p className={`font-black tracking-tight text-white ${portrait ? "text-[36px] leading-[1.1]" : "text-[46px] leading-[1.1]"}`}>
            {words.map((w, i) => {
              const p = seg(lt, 2.25 + i * 0.14, 2.55 + i * 0.14);
              const last = i === words.length - 1;
              return (
                <Fragment key={i}>{i === 5 && <br />}<span className="relative mx-[0.13em] inline-block" style={{ opacity: p, transform: `translateY(${(1 - back(p)) * 30}px) scale(${lerp(1.4, 1, eo(p))})` }}>
                  {last && <span className="absolute inset-x-[-5px] bottom-1 top-1 origin-left rounded-md bg-accent" style={{ transform: `scaleX(${eo(seg(lt, 3.3, 3.6))})` }} />}
                  <span className={last ? "relative text-ink" : "relative"}>{w}</span>
                </span></Fragment>
              );
            })}
          </p>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-white" style={{ opacity: flash * 0.9 }} />
    </div>
  );
}

const MESSY = [
  ["Denim jacket", "2,499 rs", "Jaket"],
  ["Summer dress", "₹1899", "Dress"],
  ["", "3199/-", "Shoes"],
  ["Linen shirt", "1,799 rs", "Shirts"],
  ["Wool overcoat", "5,999", "Coats"],
];
function Problem({ lt, W, portrait }) {
  const sw = portrait ? 330 : 450; const sx = portrait ? (W - sw) / 2 : W * 0.05; const sy = portrait ? 60 : 95;
  const bad = [[0, 2, 0.8], [2, 0, 1.3], [1, 1, 1.8], [2, 1, 2.3]];
  const count = Math.round(lerp(3, 48, eo(seg(lt, 0.4, 3.8))));
  const toasts = ["is this available?", "price pls", "do you ship to Pune?"];
  return (
    <div className="absolute inset-0" style={{ transform: `scale(${lerp(1, 1.04, lt / 4.2)})` }}>
      <SheetCard x={sx} y={sy} w={sw} title="products (final) v3.xlsx">
        <div className="grid grid-cols-[1.3fr_1fr_0.9fr] border-b border-[#e3e3e3] bg-[#f8f9fa] px-3 py-1.5 text-[12px] font-semibold text-[#5f6368]"><span>Name</span><span>Price</span><span>Category</span></div>
        {MESSY.map((r, ri) => (
          <div key={ri} className="grid grid-cols-[1.3fr_1fr_0.9fr] border-b border-[#eee] px-3 py-2 text-[14px] text-ink">
            {r.map((c, ci) => {
              const b = bad.find(([a, bb]) => a === ri && bb === ci);
              const p = b ? seg(lt, b[2], b[2] + 0.3) : 0;
              return (
                <span key={ci} className="relative">
                  {c || <span className="inline-block h-4 w-20 rounded bg-[#fde7e7]" style={{ opacity: p }} />}
                  {b && <span className="absolute -bottom-0.5 left-0 h-[3px] w-[85%] origin-left rounded bg-[repeating-linear-gradient(90deg,#d6001c_0_4px,transparent_4px_6px)]" style={{ transform: `scaleX(${eo(p)})` }} />}
                </span>
              );
            })}
          </div>
        ))}
      </SheetCard>
      <div style={box(portrait ? W / 2 - 110 : W * 0.66, portrait ? 330 : 110, { width: 220 })}>
        <div className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2.5 shadow-[0_18px_40px_rgba(0,0,0,.3)]">
          <ChatCircleDots size={24} weight="fill" className="text-accent-strong" />
          <span className="text-[14px] font-semibold text-ink">Unread DMs</span>
          <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-[13px] font-bold tabular-nums text-ink">{count}</span>
        </div>
        {toasts.map((m, i) => {
          const p = eo(seg(lt, 1.0 + i * 0.8, 1.4 + i * 0.8));
          return <div key={m} className="mt-2 rounded-2xl rounded-tl-sm bg-white/95 px-3 py-2 text-[14px] text-ink shadow-md" style={{ opacity: p, transform: `translateX(${(1 - p) * 60}px)` }}>{m}</div>;
        })}
      </div>
    </div>
  );
}

function Connect({ lt, W, H, portrait }) {
  const cardW = portrait ? 200 : 210;
  const A = portrait ? { x: W / 2 - cardW / 2, y: 40 } : { x: W * 0.08, y: H * 0.26 };
  const B = portrait ? { x: W / 2 - cardW / 2, y: 300 } : { x: W - W * 0.08 - cardW, y: H * 0.26 };
  const btn = portrait ? { x: W / 2, y: 228 } : { x: W / 2, y: H * 0.36 };
  const mp = eo(seg(lt, 0.2, 1.2));
  const cur = { x: lerp(W * 0.85, btn.x + 10, mp), y: lerp(H * 0.92, btn.y + 6, mp) };
  const press = seg(lt, 1.25, 1.35) * (1 - seg(lt, 1.35, 1.5));
  const done = lt > 1.45;
  const line = eo(seg(lt, 1.5, 2.2));
  const rows = Math.round(24 * seg(lt, 2.0, 3.4));
  const checks = ["Prices cleaned to ₹", "Columns matched", "Photos found"];
  const ay = A.y + 60, by = B.y + 60;
  const [x1, y1, x2, y2] = portrait ? [A.x + cardW / 2, A.y + 120, B.x + cardW / 2, B.y] : [A.x + cardW, ay, B.x, by];
  return (
    <div className="absolute inset-0">
      <svg className="absolute inset-0" width={W} height={H} aria-hidden="true">
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeOpacity=".35" strokeWidth="2" pathLength="1" style={{ strokeDasharray: `${line} 1` }} />
        {lt > 2.0 && [0, 1, 2, 3].map((k) => {
          const f = (lt * 0.8 + k / 4) % 1;
          return <circle key={k} cx={lerp(x1, x2, f)} cy={lerp(y1, y2, f)} r="5" fill="#34c759" opacity={Math.sin(f * Math.PI)} />;
        })}
      </svg>
      <div style={box(A.x, A.y, { width: cardW })} className="rounded-2xl bg-white p-4 shadow-[0_20px_50px_rgba(0,0,0,.35)]">
        <div className="flex items-center gap-2 text-[15px] font-semibold text-ink"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[#188038] text-white"><Table size={20} weight="fill" /></span> Google Sheet</div>
        <p className="mt-2 text-[13px] text-ink-muted">products (final) v3</p>
        <div className="mt-2 h-2 rounded-full bg-[#eee]"><div className="h-2 rounded-full bg-[#188038]" style={{ width: `${(rows / 24) * 100}%` }} /></div>
      </div>
      <div style={box(B.x, B.y, { width: cardW })} className="rounded-2xl bg-white p-4 shadow-[0_20px_50px_rgba(0,0,0,.35)]">
        <div className="flex items-center gap-2 text-[15px] font-semibold text-ink"><span className="grid h-9 w-9 place-items-center rounded-lg bg-ink text-white"><Storefront size={20} weight="fill" /></span> Your store</div>
        <p className="mt-2 text-[13px] tabular-nums text-ink-muted">{lt < 2 ? "Waiting for data" : rows < 24 ? `Reading rows ${rows}/24` : "24 products ready"}</p>
        <div className="mt-2 space-y-1.5">
          {checks.map((c, i) => {
            const p = seg(lt, 3.4 + i * 0.5, 3.7 + i * 0.5);
            return <div key={c} className="flex items-center gap-1.5 text-[13px] text-ink" style={{ opacity: p }}><span className="grid h-4 w-4 place-items-center rounded-full bg-[#34c759] text-white" style={{ transform: `scale(${back(p)})` }}><Check size={10} weight="bold" /></span>{c}</div>;
          })}
        </div>
      </div>
      <div style={box(btn.x, btn.y, { transform: `translate(-50%,-50%) scale(${1 - press * 0.08})` })} className={`flex items-center gap-2 whitespace-nowrap rounded-full px-5 py-3 text-[15px] font-bold shadow-lg ${done ? "bg-[#34c759] text-white" : "bg-white text-ink"}`}>
        {done ? <><Check size={18} weight="bold" /> Connected</> : <><Table size={18} weight="fill" className="text-[#188038]" /> Connect Google Sheet</>}
      </div>
      {press > 0 && <div style={box(btn.x - 60, btn.y - 60, { width: 120, height: 120, opacity: 1 - seg(lt, 1.3, 1.8), transform: `scale(${0.3 + seg(lt, 1.3, 1.8)})` })} className="rounded-full border-2 border-white/70" />}
      {lt < 2.2 && <Cursor x={cur.x} y={cur.y} press={press} />}
    </div>
  );
}

const SWATCHES = ["#111111", "#2f6fed", BRAND, "#1f8a4c", "#8b5cf6"];
function Setup({ lt, W, portrait }) {
  const name = typed("Mira Studio", lt, 0.2, 1.0);
  const logo = seg(lt, 1.1, 1.4);
  const picked = lt > 1.5;
  const sub = typed("mirastudio", lt, 1.9, 2.6);
  const dns = seg(lt, 3.0, 3.3); const ssl = seg(lt, 3.4, 3.7);
  const live = lt > 3.4;
  const cw = portrait ? 330 : 340; const cx = portrait ? (W - cw) / 2 : W * 0.05;
  const Field = ({ label, children, on }) => (
    <div className="mt-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
      <div className={`mt-1 flex h-9 items-center gap-2 rounded-lg border px-2.5 text-[14px] text-ink ${on ? "border-ink" : "border-[#e2e2e2]"}`}>{children}</div>
    </div>
  );
  const pw = portrait ? 330 : 330; const px = portrait ? (W - pw) / 2 : W * 0.53; const py = portrait ? 372 : 90;
  return (
    <div className="absolute inset-0">
      <div style={box(cx, portrait ? 22 : 40, { width: cw })} className="rounded-2xl bg-white p-4 shadow-[0_24px_60px_rgba(0,0,0,.35)]">
        <p className="text-[15px] font-bold text-ink">Set up your store</p>
        <Field label="Store name" on={lt > 0.2 && lt < 1.05}>{name}<span className="h-4 w-px bg-ink" style={{ opacity: lt > 0.2 && lt < 1.05 ? 1 : 0 }} /></Field>
        <div className="mt-3 flex items-center gap-4">
          <div><p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Logo</p><div className="mt-1 grid h-9 w-9 place-items-center rounded-lg border border-dashed border-[#d5d5d5]"><Logo size={28} p={logo} /></div></div>
          <div><p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Brand colour</p>
            <div className="mt-1 flex gap-1.5">{SWATCHES.map((c) => <span key={c} className="h-7 w-7 rounded-full" style={{ background: c, boxShadow: picked && c === BRAND ? `0 0 0 2px #fff, 0 0 0 4px ${c}` : "none" }} />)}</div>
          </div>
        </div>
        <Field label="Your subdomain" on={lt > 1.9 && lt < 2.75}><Globe size={15} className="text-ink-muted" /><span>{sub}<span className="h-4 w-px bg-ink" style={{ opacity: lt > 1.9 && lt < 2.75 ? 1 : 0 }} /></span><span className="ml-auto text-ink-muted">.looqstore.com</span></Field>
        <div className="mt-3 space-y-1.5">
          {[["mirastudio.looqstore.com is yours", dns], ["Secure (HTTPS) and live", ssl]].map(([l, p]) => (
            <div key={l} className="flex items-center gap-1.5 text-[13px] text-ink" style={{ opacity: p }}><span className="grid h-4 w-4 place-items-center rounded-full bg-[#34c759] text-white" style={{ transform: `scale(${back(p)})` }}><Check size={10} weight="bold" /></span>{l}</div>
          ))}
        </div>
      </div>
      <div style={box(px, py, { width: pw })} className="overflow-hidden rounded-xl bg-white shadow-[0_24px_60px_rgba(0,0,0,.35)]">
        <div className="flex items-center gap-2 border-b border-[#eee] bg-[#fafafa] px-3 py-2">
          <span className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 rounded-full bg-[#ddd]" />)}</span>
          <div className="flex-1"><UrlBar small url={live ? DOMAIN : "preview"} /></div>
        </div>
        <div className="flex items-center gap-2 px-3 py-2.5 text-white transition-colors duration-300" style={{ background: picked ? BRAND : "#222" }}>
          <Logo size={22} p={logo} />
          <span className="text-[14px] font-bold">{name || "Your store"}</span>
          <ShoppingBag size={16} className="ml-auto" />
        </div>
        <div className="grid grid-cols-3 gap-2 p-3">
          {PRODUCTS.slice(0, portrait ? 3 : 6).map((p) => <img key={p.name} src={p.src} alt="" className="aspect-square w-full rounded-md object-cover" />)}
        </div>
      </div>
    </div>
  );
}

function Site({ lt, W, H, portrait }) {
  const bw = portrait ? 344 : W * 0.9; const bh = portrait ? 470 : 412; const bx = (W - bw) / 2; const by = portrait ? 22 : 16;
  const cols = portrait ? 2 : 4;
  const scrollY = eo(seg(lt, 1.6, 3.4)) * (portrait ? 330 : 230);
  const target = portrait ? { x: bx + bw * 0.27, y: by + 420 } : { x: bx + bw * 0.16, y: by + 300 };
  const cp = eo(seg(lt, 3.0, 3.85));
  const cur = { x: lerp(bx + bw * 0.8, target.x, cp), y: lerp(by + bh * 0.9, target.y, cp) };
  const press = seg(lt, 3.85, 3.95) * (1 - seg(lt, 3.95, 4.1));
  const zoom = lerp(0.94, 1, eo(seg(lt, 0, 0.7)));
  return (
    <div className="absolute inset-0">
      <div style={box(bx, by, { width: bw, height: bh, transform: `scale(${zoom})` })} className="overflow-hidden rounded-xl bg-white shadow-[0_30px_80px_rgba(0,0,0,.5)]">
        <div className="relative z-10 flex items-center gap-2 border-b border-[#eee] bg-[#fafafa] px-3 py-2">
          <span className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 rounded-full bg-[#ddd]" />)}</span>
          <div className="mx-auto w-[60%]"><UrlBar url={`https://${DOMAIN}`} /></div>
        </div>
        <div style={{ transform: `translateY(${-scrollY}px)` }}>
          <div className="flex items-center gap-3 px-4 py-3">
            <Logo size={26} />
            <span className="text-[16px] font-black tracking-tight text-ink">Mira Studio</span>
            {!portrait && <nav className="ml-6 flex gap-5 text-[13px] text-ink-muted">{["New in", "Shirts", "Dresses", "Sale"].map((n) => <span key={n}>{n}</span>)}</nav>}
            <ShoppingBag size={20} className="ml-auto text-ink" />
          </div>
          <div className="mx-4 flex items-center overflow-hidden rounded-xl" style={{ background: BRAND }}>
            <div className="flex-1 p-5 text-white" style={{ opacity: seg(lt, 0.2, 0.6), transform: `translateX(${(1 - eo(seg(lt, 0.2, 0.6))) * -20}px)` }}>
              <p className="text-[12px] font-semibold uppercase tracking-widest opacity-80">Summer edit</p>
              <p className={`${portrait ? "text-[22px]" : "text-[30px]"} font-black leading-tight`}>Linen, cotton and easy layers</p>
              <span className="mt-3 inline-block rounded-full bg-white px-3.5 py-1.5 text-[12px] font-bold" style={{ color: BRAND }}>Shop now</span>
            </div>
            {!portrait && <img src={IMG.dress} alt="" className="h-[170px] w-[200px] object-cover" />}
          </div>
          <p className="px-4 pb-2 pt-4 text-[15px] font-bold text-ink">New in</p>
          <div className="grid gap-3 px-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
            {PRODUCTS.map((p, i) => {
              const q = seg(lt, 0.6 + (i % 4) * 0.2, 0.95 + (i % 4) * 0.2);
              const hover = i === 0 && cp > 0.9;
              return (
                <div key={p.name} style={{ opacity: q, transform: `translateY(${(1 - eo(q)) * 24}px) scale(${hover ? 1.03 : 1})` }} className="transition-transform">
                  <img src={p.src} alt="" className="aspect-[4/5] w-full rounded-lg object-cover" />
                  <p className="mt-1.5 truncate text-[12px] text-ink">{p.name}</p>
                  <p className="text-[12px] font-bold text-ink">{p.price}</p>
                </div>
              );
            })}
          </div>
          <p className="py-5 text-center text-[11px] text-ink-muted">Powered by looq</p>
        </div>
      </div>
      {lt > 2.9 && <Cursor x={cur.x} y={cur.y} press={press} />}
    </div>
  );
}

function OrderScene({ lt, W, portrait }) {
  const px = W / 2 - 115; const py = portrait ? 28 : 18;
  const sizeOn = lt > 0.65; const sheet = eo(seg(lt, 1.35, 1.8));
  const nameV = typed("Priya Sharma", lt, 1.8, 2.2); const phoneV = typed("+91 98xxx xx210", lt, 2.2, 2.6); const addrV = typed("12 MG Road, Pune 411001", lt, 2.6, 3.0);
  const qr = seg(lt, 3.05, 3.35);
  return (
    <div className="absolute inset-0">
      <Phone x={px} y={py}>
        <div className="px-2 pb-1 pt-6"><UrlBar small url={DOMAIN} /></div>
        <img src={IMG.shirt} alt="" className="h-[170px] w-full object-cover" />
        <div className="px-3 pt-2">
          <p className="text-[15px] font-bold text-ink">Linen shirt</p>
          <p className="text-[15px] font-black text-ink">₹1,799</p>
          <div className="mt-2 flex gap-1.5">
            {["S", "M", "L"].map((z) => <span key={z} className={`grid h-8 w-8 place-items-center rounded-full border text-[12px] font-semibold ${z === "M" && sizeOn ? "border-ink bg-ink text-white" : "border-[#ddd] text-ink"}`}>{z}</span>)}
          </div>
          <div className="mt-3 rounded-full py-2.5 text-center text-[13px] font-bold text-white" style={{ background: BRAND }}>Buy now</div>
        </div>
        <div className="absolute inset-x-0 bottom-0 z-10 rounded-t-[22px] bg-white px-3.5 pb-4 pt-3.5 shadow-[0_-12px_30px_rgba(0,0,0,.18)]" style={{ transform: `translateY(${(1 - sheet) * 100}%)` }}>
          <p className="text-[14px] font-bold text-ink">Where should we deliver?</p>
          {[nameV, phoneV, addrV].map((v, i) => (
            <div key={i} className="mt-1.5 flex h-8 items-center rounded-lg border border-[#e2e2e2] px-2.5 text-[12px] text-ink">{v || <span className="text-[#aaa]">{["Name", "Phone", "Address"][i]}</span>}</div>
          ))}
          <div className="mt-2 flex items-center gap-2 rounded-lg bg-[#f6f6f6] px-2.5 py-1.5" style={{ opacity: qr }}>
            <QrCode size={18} className="text-ink" />
            <p className="text-[10px] leading-tight text-ink-muted"><span className="font-semibold text-ink">UPI QR available</span><br />shown only if the seller added one</p>
          </div>
          <div className="mt-2.5 flex items-center justify-center gap-1.5 rounded-full bg-[#25d366] py-2.5 text-[12px] font-bold text-white"><PaperPlaneRight size={14} weight="fill" /> Send order on WhatsApp</div>
        </div>
        <Tap x={80} y={312} p={seg(lt, 0.6, 1.1)} />
        <Tap x={115} y={358} p={seg(lt, 1.2, 1.7)} />
        <Tap x={115} y={392} p={seg(lt, 3.8, 4.3)} />
      </Phone>
      {!portrait && (
        <div style={box(W / 2 + 150, 120, { width: 230 })}>
          <p className="text-[13px] font-semibold uppercase tracking-wider text-white/60">No payment gateway needed</p>
          {["The order goes to your WhatsApp", "You choose how to get paid", "UPI QR, cash on delivery or your own link"].map((l, i) => {
            const q = eo(seg(lt, 1.8 + i * 0.4, 2.2 + i * 0.4));
            return <p key={l} className="mt-2.5 flex items-start gap-2 text-[14px] leading-snug text-white" style={{ opacity: q, transform: `translateY(${(1 - q) * 10}px)` }}><Check size={15} weight="bold" className="mt-0.5 shrink-0 text-[#34c759]" />{l}</p>;
          })}
        </div>
      )}
    </div>
  );
}

const CHAT_THEMES = {
  whatsapp: { name: "WhatsApp", head: "#008069", bg: "#efeae2", out: "#d9fdd3", tick: "#53bdeb" },
  telegram: { name: "Telegram", head: "#2a9ee6", bg: "#cfe3d1", out: "#e1ffc7", tick: "#4fae4e" },
};
const ORDER_LINES = ["New order #1042", "Linen shirt · M × 1 · ₹1,799", `${DOMAIN}/p/linen-shirt`, "Priya Sharma · +91 98xxx xx210", "12 MG Road, Pune 411001"];
function ChatScene({ lt, W, portrait, theme }) {
  const th = CHAT_THEMES[theme];
  const px = W / 2 - 115; const py = portrait ? 28 : 18;
  const sent = lt > 0.95; const msg = eo(seg(lt, 0.95, 1.25));
  const replyTyping = lt > 2.2 && lt < 2.9; const reply = eo(seg(lt, 2.9, 3.2)); const qr = eo(seg(lt, 3.3, 3.7));
  return (
    <div className="absolute inset-0">
      <Phone x={px} y={py}>
        <div className="flex h-full flex-col" style={{ background: th.bg }}>
          <div className="flex items-center gap-2 px-3 pb-2 pt-7 text-white" style={{ background: th.head }}>
            <Logo size={30} />
            <div className="min-w-0"><p className="text-[13px] font-semibold leading-tight">Mira Studio</p><p className="text-[10px] opacity-80">{replyTyping ? "typing…" : "online"}</p></div>
          </div>
          <div className="flex-1 space-y-2 overflow-hidden p-2.5">
            {sent && (
              <div className="ml-auto max-w-[94%] rounded-xl rounded-tr-sm p-2.5 shadow-sm" style={{ background: th.out, opacity: msg, transform: `translateY(${(1 - msg) * 14}px)` }}>
                {ORDER_LINES.map((l, i) => <p key={l} className={`text-[11.5px] leading-snug ${i === 2 ? "text-[#027eb5] underline" : i === 0 ? "font-semibold text-ink" : "text-ink"}`}>{l}</p>)}
                <p className="mt-0.5 text-right"><Checks size={14} weight="bold" style={{ color: reply > 0 ? th.tick : "#999", display: "inline" }} /></p>
              </div>
            )}
            {replyTyping && <div className="w-fit rounded-xl rounded-tl-sm bg-white px-3 py-2"><span className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 rounded-full bg-[#999]" style={{ opacity: 0.4 + 0.6 * Math.abs(Math.sin(lt * 6 + i)) }} />)}</span></div>}
            {reply > 0 && (
              <div className="max-w-[88%] rounded-xl rounded-tl-sm bg-white p-2.5 text-[11.5px] leading-snug text-ink shadow-sm" style={{ opacity: reply, transform: `translateY(${(1 - reply) * 12}px)` }}>
                Thanks Priya! Pay by UPI below, or choose cash on delivery.
                <div className="mt-2 flex items-center gap-2" style={{ opacity: qr }}><FakeQr size={52} /><span className="text-[10px] text-ink-muted">Mira Studio<br />UPI</span></div>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 bg-[#f0f0f0] p-2">
            <div className="h-8 flex-1 truncate rounded-full bg-white px-3 py-2 text-[11px] text-ink-muted">{sent ? "Message" : "Hi Mira Studio, I'd like to order: Linen shirt…"}</div>
            <span className="grid h-8 w-8 place-items-center rounded-full text-white" style={{ background: th.head }}><PaperPlaneRight size={14} weight="fill" /></span>
          </div>
        </div>
        <Tap x={196} y={392} p={seg(lt, 0.7, 1.2)} />
      </Phone>
      {!portrait && (
        <div style={box(W / 2 - 335, 150, { width: 200 })} className="text-right">
          <p className="text-[13px] font-semibold uppercase tracking-wider text-white/60">Orders arrive on</p>
          <div className="mt-2 flex justify-end gap-2">
            {Object.entries(CHAT_THEMES).map(([k, v]) => <span key={k} className={`rounded-full px-3 py-1.5 text-[14px] font-semibold ${k === theme ? "text-white" : "bg-white/15 text-white/60"}`} style={k === theme ? { background: v.head } : undefined}>{v.name}</span>)}
          </div>
          <p className="mt-3 text-[14px] leading-snug text-white/70">How you get paid is between you and your customer.</p>
        </div>
      )}
    </div>
  );
}

function SheetScene({ lt, W, portrait }) {
  const sw = portrait ? 340 : 620; const sx = (W - sw) / 2; const sy = 90;
  const tab = lt > 0.3;
  const row = eo(seg(lt, 0.6, 1.0)); const glow = 1 - seg(lt, 2.0, 3.2);
  const stock = lt > 1.6 ? 11 : 12;
  const cols = portrait ? ["Order", "Item", "Amount", "Status"] : ["Order", "Customer", "Item", "Amount", "Status", "Via"];
  const grid = portrait ? "grid-cols-[0.8fr_1.3fr_0.9fr_0.8fr]" : "grid-cols-[0.7fr_1fr_1.25fr_0.8fr_0.8fr_0.9fr]";
  const fresh = portrait ? ["#1042", "Linen shirt (M)", "₹1,799", "New"] : ["#1042", "Priya S.", "Linen shirt (M)", "₹1,799", "New", "WhatsApp"];
  const old = portrait ? [["#1041", "Summer dress", "₹1,899", "Paid"], ["#1040", "Denim jacket", "₹2,499", "Shipped"]] : [["#1041", "Aman K.", "Summer dress", "₹1,899", "Paid", "WhatsApp"], ["#1040", "Riya M.", "Denim jacket", "₹2,499", "Shipped", "Telegram"]];
  const pill = { New: "bg-[#fff4d6] text-[#9a6700]", Paid: "bg-[#e8f8ee] text-[#1f8a4c]" };
  const Row = ({ r, style }) => (
    <div style={style} className={`grid ${grid} items-center border-b border-[#eee] px-3 py-2.5 text-[13px] text-ink`}>
      {r.map((c, i) => <span key={i} className={pill[c] ? `w-fit rounded-full px-2 py-0.5 text-[12px] font-semibold ${pill[c]}` : "truncate"}>{c}</span>)}
    </div>
  );
  return (
    <div className="absolute inset-0" style={{ transform: `scale(${lerp(1.06, 1, eo(seg(lt, 0, 0.6)))})` }}>
      <SheetCard x={sx} y={sy} w={sw} title="products (final) v3">
        <div className="flex gap-1 border-b border-[#e3e3e3] bg-[#f8f9fa] px-2 pt-1.5 text-[12px]">
          <span className={`rounded-t-md px-3 py-1 ${!tab ? "bg-white font-semibold text-ink" : "text-[#5f6368]"}`}>Products</span>
          <span className={`rounded-t-md px-3 py-1 ${tab ? "bg-white font-semibold text-ink" : "text-[#5f6368]"}`}>Orders</span>
        </div>
        <div className={`grid ${grid} border-b border-[#e3e3e3] px-3 py-1.5 text-[12px] font-semibold text-[#5f6368]`}>{cols.map((c) => <span key={c}>{c}</span>)}</div>
        <div style={{ height: row * 42, overflow: "hidden" }}>
          <Row r={fresh} style={{ background: `rgba(52,199,89,${0.18 * glow})`, transform: `translateY(${(1 - row) * -20}px)` }} />
        </div>
        {old.map((r) => <Row key={r[0]} r={r} />)}
      </SheetCard>
      <div style={box(portrait ? W / 2 - 110 : sx + sw - 230, sy + (portrait ? 250 : 230), { width: 220, opacity: seg(lt, 1.3, 1.6) })} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-[14px] text-ink shadow-lg">
        <Package size={18} className="text-ink-muted" /> Linen shirt stock
        <span className="ml-auto font-bold tabular-nums">{stock}</span>
      </div>
    </div>
  );
}

function End({ lt, portrait, theme }) {
  const a = eo(seg(lt, 0.1, 0.6)); const b = eo(seg(lt, 0.6, 1.1));
  return (
    <div className="absolute inset-0 grid place-items-center px-6 text-center">
      <div>
        <p className={`font-black tracking-tight text-white ${portrait ? "text-[32px] leading-tight" : "text-[46px]"}`} style={{ opacity: a, transform: `translateY(${(1 - a) * 20}px)` }}>Your sheet. Your store. Live in minutes.</p>
        <p className={`mt-2 font-extrabold tracking-tight text-accent ${portrait ? "text-[24px]" : "text-[32px]"}`} style={{ opacity: b, transform: `translateY(${(1 - b) * 20}px)` }}>Orders straight to {CHAT_THEMES[theme].name}.</p>
        <p className="mt-5 text-[15px] font-semibold text-white/70" style={{ opacity: seg(lt, 1.2, 1.6) }}>looq store · early access open</p>
      </div>
    </div>
  );
}

/* ---------- film ---------- */
export default function StoreFilm({ className = "" }) {
  const portrait = !useMedia("(min-width: 640px)", true);
  const W = portrait ? 380 : 780; const H = portrait ? 600 : 540;
  const wrapRef = useRef(null);
  const inView = useInView(wrapRef, { amount: 0.35 });
  const reduced = useReducedMotion();
  const [userPaused, setUserPaused] = useState(false);
  const playing = inView && !userPaused && !reduced;
  const { t, cycle, seek } = useFilmClock(playing);
  const [scale, setScale] = useState(1);
  const [soundOn, setSoundOn] = useState(false);
  const sound = useRef(null);
  const prevT = useRef(0);

  useEffect(() => {
    const el = wrapRef.current; if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / W));
    ro.observe(el); return () => ro.disconnect();
  }, [W]);

  // each time the film comes into view it starts from the hook
  useEffect(() => { if (!inView && !reduced) seek(0); }, [inView, reduced, seek]);
  // reduced motion: hold the chat scene, which tells the whole story in one frame
  useEffect(() => { if (reduced) seek(at("chat") + 4.5); }, [reduced, seek]);

  // fire sound cues and the beat between the previous and current clock time
  useEffect(() => {
    const p = prevT.current; prevT.current = t;
    const s = sound.current;
    if (!soundOn || !s || !playing || t <= p || t - p > 0.5) return;
    for (const c of CUES) if (c.t > p && c.t <= t) s.fx[c.fx]();
    const beat = 0.5;
    for (let b = Math.floor(p / beat) + 1; b <= Math.floor(t / beat); b++) {
      if (b * beat < 2.05) continue; // the hook runs on buzzes, the beat drops at the cut
      const sceneIdx = SCENES.findIndex((sc) => b * beat >= sc.start && b * beat < sc.start + sc.d);
      const chord = CHORDS[Math.max(0, sceneIdx) % CHORDS.length];
      s.fx.pluck(chord[b % chord.length] * 2);
      if (b % 2 === 0) s.fx.kick();
    }
  }, [t, soundOn, playing]);

  useEffect(() => () => sound.current?.close(), []);

  const toggleSound = () => {
    if (!sound.current) sound.current = createSound();
    if (!sound.current) return;
    if (sound.current.ctx.state === "suspended") sound.current.ctx.resume();
    setSoundOn((v) => !v);
  };

  const theme = cycle % 2 === 0 ? "whatsapp" : "telegram";
  const current = SCENES.find((s) => t >= s.start && t < s.start + s.d) || SCENES[0];
  const capText = current.id === "chat" ? `Buy now opens ${CHAT_THEMES[theme].name} with the product, link and address. You take it from there.` : current.cap;
  const capP = seg(t - current.start, 0.2, 0.6) * (1 - seg(t - current.start, current.d - 0.3, current.d));

  const renderScene = (s, lt) => {
    const props = { lt, W, H, portrait, theme };
    switch (s.id) {
      case "hook": return <Hook {...props} />;
      case "problem": return <Problem {...props} />;
      case "connect": return <Connect {...props} />;
      case "setup": return <Setup {...props} />;
      case "site": return <Site {...props} />;
      case "order": return <OrderScene {...props} />;
      case "chat": return <ChatScene {...props} />;
      case "sheet": return <SheetScene {...props} />;
      default: return <End {...props} />;
    }
  };

  const onScrub = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    seek(clamp((e.clientX - r.left) / r.width) * TOTAL * 0.999);
  };

  return (
    <div className={`relative ${className}`}>
      <div
        ref={wrapRef}
        role="img"
        aria-label="Animated story: DMs pile up, a messy Google Sheet is connected to looq store, the seller adds a name, logo, colour and picks a looq subdomain, shoppers browse the full website, tap Buy now and send the order with product, link and address to the seller on WhatsApp or Telegram, and the order is saved back to the sheet."
        className="relative overflow-hidden rounded-[28px] bg-[radial-gradient(120%_90%_at_30%_0%,#2a2a2e_0%,#111113_60%)] shadow-[0_40px_100px_-30px_rgba(0,0,0,.5)]"
        style={{ height: H * scale }}
      >
        <div className="absolute left-0 top-0 origin-top-left" style={{ width: W, height: H, transform: `scale(${scale})` }}>
          {SCENES.map((s) => {
            const lt = t - s.start;
            if (lt < -0.35 || lt > s.d) return null;
            const fin = seg(lt, -0.35, 0.1); const fout = 1 - seg(lt, s.d - 0.35, s.d);
            const o = s.id === "hook" ? fout : s.id === "end" ? fin : Math.min(fin, fout);
            const sc = lerp(1.05, 1, eo(fin)) * lerp(0.97, 1, fout);
            return <div key={s.id} className="absolute inset-0" style={{ opacity: o, transform: `scale(${s.id === "hook" ? lerp(0.97, 1, fout) : sc})` }}>{renderScene(s, lt)}</div>;
          })}
        </div>

        {capText && (
          <div className="pointer-events-none absolute inset-x-0 bottom-14 flex justify-center px-4" style={{ opacity: capP }}>
            <p className="max-w-[92%] rounded-xl bg-black/60 px-3.5 py-2 text-center text-[13px] font-medium leading-snug text-white backdrop-blur sm:text-[15px]">{capText}</p>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-black/60 to-transparent px-4 pb-3 pt-6 text-white">
          <button type="button" onClick={() => setUserPaused((v) => !v)} aria-label={playing ? "Pause" : "Play"} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            {playing ? <Pause size={16} weight="fill" /> : <Play size={16} weight="fill" />}
          </button>
          <div role="slider" tabIndex={0} aria-label="Seek" aria-valuemin={0} aria-valuemax={Math.round(TOTAL)} aria-valuenow={Math.round(t)} onClick={onScrub}
            onKeyDown={(e) => { if (e.key === "ArrowRight") seek(Math.min(TOTAL - 0.01, t + 2)); if (e.key === "ArrowLeft") seek(Math.max(0, t - 2)); }}
            className="relative h-5 flex-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/25" />
            <div className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-accent" style={{ width: `${(t / TOTAL) * 100}%` }} />
            {SCENES.slice(1).map((s) => <span key={s.id} className="absolute top-1/2 h-2 w-0.5 -translate-y-1/2 bg-white/40" style={{ left: `${(s.start / TOTAL) * 100}%` }} />)}
          </div>
          <span className="shrink-0 text-[12px] tabular-nums text-white/80">{fmt(t)} / {fmt(TOTAL)}</span>
          <button type="button" onClick={toggleSound} aria-label={soundOn ? "Mute" : "Turn sound on"} aria-pressed={soundOn} className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-2.5 text-[12px] font-semibold hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            {soundOn ? <SpeakerHigh size={16} weight="fill" /> : <SpeakerSlash size={16} weight="fill" />}
            <span className="max-sm:hidden">{soundOn ? "Sound on" : "Sound"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
