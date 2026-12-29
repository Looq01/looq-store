import { useEffect, useRef, useState } from "react";
import WavingHand from "./WavingHand";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, ArrowUp, SpinnerGap, X } from "@phosphor-icons/react";
import { API_URL, SIGNUP_URL, useMedia } from "../lib";
import { cleanSlug, slugify, unwrap } from "../Signup";

/* ---------- limits and copy ---------- */

const MAX_SENT = 16;      // the chat endpoint only ever sees the last 16 messages
const MAX_STORED = 40;    // and the tab remembers at most 40 (sessionStorage)
const MAX_LEN = 1000;
const KEY = "looq-store:helper:v1";

const CREATE = "Create my shop";
const RETRY = "Try again";
const QUICK = [CREATE, "How much does it cost?", "How do orders work?", "Can I self-host?"];
const GREETING = "Hi! I'm the looq helper. Ask me anything about looq store, or I can open your shop with you right here. It takes about two minutes, and you never need a password.";
const NO_PASSWORD = "No password needed here. After paying you're signed in automatically, and you can set a password later.";

const field = "h-11 w-full min-w-0 rounded-tile border border-border bg-white px-3.5 text-[16px] text-ink outline-none transition-colors placeholder:text-ink-muted/60 focus:border-ink";
const sendBtn = "grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-white transition hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40";
const bigBtn = "inline-flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-ink px-6 text-[15px] font-semibold text-white transition hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const linkBtn = "inline-flex min-h-[44px] items-center px-1 text-[13px] font-semibold text-ink-muted underline underline-offset-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50";
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/* ---------- small helpers ---------- */

let counter = 0;
const uid = () => `m${Date.now().toString(36)}${(counter += 1)}`;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const money = (sym, v) => `${sym}${Number.isInteger(v) ? v.toLocaleString("en-IN") : v.toFixed(2)}`;

function waitText(sec) {
  const s = Number(sec);
  if (!Number.isFinite(s) || s <= 0) return "a little while";
  if (s < 90) return `${Math.ceil(s)} seconds`;
  if (s < 5400) return `${Math.ceil(s / 60)} minutes`;
  return `about ${Math.ceil(s / 3600)} hours`;
}

/** True when the text looks like a card number, a CVV/PIN or a password: never sent anywhere. */
function looksSensitive(t) {
  if (/\b(?:\d[ -]?){13,19}\b/.test(t)) return true;
  if (/\b(cvv|cvc|pin)\b\s*(is|=|:)?\s*\d{3,6}\b/i.test(t)) return true;
  if (/\b(password|passwd|pwd|passcode)\b\s*(is|=|:)/i.test(t)) return true;
  if (/^\S{8,64}$/.test(t) && !/^(https?:|www\.)/i.test(t) && !t.includes("@")) {
    const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(t)).length;
    if (classes >= 3 && /\d/.test(t)) return true;
  }
  return false;
}

function load() {
  try {
    const j = JSON.parse(window.sessionStorage.getItem(KEY) || "null");
    if (j && Array.isArray(j.messages) && j.messages.length) return j;
  } catch { /* corrupt or blocked: start fresh */ }
  return null;
}
function save(data) {
  try { window.sessionStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage blocked: fine */ }
}

async function post(path, body) {
  const res = await fetch(`${API_URL}/api/platform${path}`, { method: "POST", headers: { "content-type": "application/json" }, credentials: "omit", body: JSON.stringify(body) });
  const j = await res.json().catch(() => null);
  return { res, j, err: j?.error || {}, d: unwrap(j) };
}

/** Friendly text for the statuses every endpoint shares. */
function commonProblem(res, err, what) {
  if (res.status === 429) return { text: `That's a lot of ${what} in a short time. Please try again in ${waitText(err.details?.retryAfterSeconds)}.` };
  if (res.status === 503) return { text: "Sign-up is paused for a moment, so I can't do this right now. You can try the regular sign-up page, or come back a bit later.", link: { href: SIGNUP_URL, label: "Open the sign-up page" } };
  return { text: "Something went wrong on our side. Please try again in a minute." };
}
const OFFLINE = "I couldn't reach looq store. Check your connection and try again.";

const INITIAL_FLOW = { storeName: "", subdomain: "", name: "", email: "", masked: "", resendAt: 0, address: "", checkoutUrl: "" };

/* ---------- the panel ---------- */

export default function Panel({ open, onClose }) {
  const reduced = useReducedMotion();
  const sheet = useMedia("(max-width: 640px)", window.matchMedia("(max-width: 640px)").matches);
  const saved = useRef(undefined);
  if (saved.current === undefined) saved.current = load();
  const [messages, setMessages] = useState(() => saved.current?.messages || [{ id: "greeting", role: "assistant", local: true, content: GREETING, suggestions: QUICK }]);
  const [step, setStep] = useState(saved.current?.step || "chat");
  const [flow, setFlow] = useState(() => ({ ...INITIAL_FLOW, ...(saved.current?.flow || {}) }));
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState(""); // never persisted
  const [price, setPrice] = useState(undefined); // undefined = loading, null = unavailable
  const ref = useRef(messages);
  const lastText = useRef("");
  const panel = useRef(null);
  const log = useRef(null);

  const add = (...ms) => {
    const next = [...ref.current, ...ms.map((m) => ({ id: uid(), ...m }))].slice(-MAX_STORED);
    ref.current = next;
    setMessages(next);
  };
  const say = (content, extra) => add({ role: "assistant", local: true, content, ...extra });
  const userSays = (content) => add({ role: "user", local: true, content });
  const patch = (p) => setFlow((f) => ({ ...f, ...p }));

  // keep the conversation and the flow step for a reload (the code is not in here, on purpose)
  useEffect(() => { save({ messages: messages.slice(-MAX_STORED), step, flow }); }, [messages, step, flow]);

  // the pay-first screen needs the live price
  useEffect(() => {
    if (step !== "done" || price !== undefined) return undefined;
    const ctrl = new AbortController();
    fetch(`${API_URL}/api/platform/pricing`, { signal: ctrl.signal, credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { const d = unwrap(j); setPrice(d && typeof d.price === "number" ? d : null); })
      .catch((e) => { if (e?.name !== "AbortError") setPrice(null); });
    return () => ctrl.abort();
  }, [step, price]);

  // newest message in view
  useEffect(() => { const el = log.current; if (el) el.scrollTop = el.scrollHeight; }, [messages, busy, step, open]);

  // focus moves in when it opens, and to the new input whenever the step changes
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => {
      const el = panel.current;
      if (!el) return;
      const target = el.querySelector("[data-focus]");
      if (sheet && step === "chat" && target?.tagName === "INPUT") el.focus(); // don't pop the phone keyboard just for opening
      else (target || el).focus({ preventScroll: true });
    }, 60);
    return () => clearTimeout(t);
  }, [open, step, sheet]);

  /* ----- chat ----- */

  async function askServer() {
    setBusy(true);
    let sent = ref.current.filter((m) => !m.local).slice(-MAX_SENT);
    while (sent.length && sent[0].role !== "user") sent = sent.slice(1);
    try {
      const { res, err, d } = await post("/onboard/chat", {
        messages: sent.map((m) => ({ role: m.role, content: String(m.content).slice(0, MAX_LEN) })),
        page: window.location.pathname,
      });
      if (res.ok && d && typeof d.reply === "string") {
        add({ role: "assistant", content: d.reply, mode: d.mode, suggestions: Array.isArray(d.suggestions) ? d.suggestions.filter((s) => typeof s === "string").slice(0, 4) : [] });
      } else if (res.status === 429) {
        say(`I'm getting a lot of questions right now. Please try again in ${waitText(err.details?.retryAfterSeconds)}.`, { suggestions: [RETRY] });
      } else if (res.status === 503) {
        say("The helper is resting for a moment. You can still sign up on the regular page.", { link: { href: SIGNUP_URL, label: "Open the sign-up page" }, suggestions: [RETRY] });
      } else {
        say("Sorry, I couldn't answer that just now.", { suggestions: [RETRY] });
      }
    } catch {
      say(OFFLINE, { suggestions: [RETRY] });
    } finally {
      setBusy(false);
    }
  }

  function sendChat(text) {
    const t = text.trim().slice(0, MAX_LEN);
    if (!t || busy) return;
    if (looksSensitive(t)) {
      say("That looks like a password or card number, so I didn't send it. Please never share those here: I will never ask for them. You don't need a password to sign up; you set one later if you want.");
      return;
    }
    lastText.current = t;
    add({ role: "user", content: t });
    askServer();
  }

  function onChip(s) {
    if (busy) return;
    if (s === RETRY) { askServer(); return; }
    if (/^create (my|a|your) shop$/i.test(s)) { startFlow(); return; }
    setStep("chat");
    sendChat(s);
  }

  /* ----- the create-my-shop flow ----- */

  function startFlow() {
    userSays(CREATE);
    setFlow({ ...INITIAL_FLOW });
    setCode("");
    setPrice(undefined);
    say("Great, let's open your shop. What's your store name?");
    setStep("storeName");
  }
  function cancelFlow() {
    say("No problem. Ask me anything, or start again when you're ready.", { suggestions: [CREATE, "How much does it cost?"] });
    setStep("chat");
  }
  function onStoreName(v) {
    const slug = cleanSlug(slugify(v));
    userSays(v);
    patch({ storeName: v, subdomain: slug });
    say(slug.length >= 3 ? "Nice name. Here's the address I'd suggest. You can edit it:" : "Nice name. Pick an address for your shop (at least 3 letters or numbers):");
    setStep("subdomain");
  }
  function onSubdomain(slug) {
    userSays(`${slug}.looqstore.com`);
    patch({ subdomain: slug });
    say("Good choice. And what's your name?");
    setStep("yourName");
  }
  function onName(v) {
    userSays(v);
    patch({ name: v });
    say(`Nice to meet you, ${v.split(/\s+/)[0]}! What's your email? We'll send a 6-digit code to confirm it. ${NO_PASSWORD}`);
    setStep("email");
  }
  function onEmail(v) {
    const last = [...ref.current].reverse().find((m) => m.role === "user");
    if (last?.content !== v) userSays(v);
    patch({ email: v });
    send({ ...flow, email: v }, false);
  }

  /** Asks the server to e-mail a code (the first time, or again for "Resend"). */
  async function send(f, resend) {
    if (busy) return;
    setBusy(true);
    try {
      const { res, err, d } = await post("/onboard/start", { storeName: f.storeName, subdomain: f.subdomain, name: f.name, email: f.email });
      if (res.ok && d && d.ok !== false) {
        const masked = typeof d.email === "string" && d.email ? d.email : f.email;
        patch({ masked, resendAt: Date.now() + (Number(d.resendAfter) > 0 ? Number(d.resendAfter) : 30) * 1000 });
        setCode("");
        say(resend ? `A new code is on its way to ${masked}.` : `We sent a 6-digit code to ${masked}. Type it below. If you can't see it, check your spam folder.`);
        setStep("otp");
      } else if (res.status === 409 && err.code === "subdomain_taken") {
        const s = err.details?.suggestion;
        patch({ subdomain: s ? cleanSlug(s) : f.subdomain });
        say(s ? `Someone just took that address. How about ${cleanSlug(s)}.looqstore.com? You can change it.` : "Someone just took that address. Please pick another one.");
        setStep("subdomain");
      } else if (res.status === 422) {
        say(`Something in those details doesn't look right${typeof err.message === "string" && err.message.length < 140 ? `: ${err.message}` : ""}. Please check your email and try again.`);
        setStep("email");
      } else {
        const p = commonProblem(res, err, "attempts");
        say(p.text, p.link ? { link: p.link } : undefined);
        if (!resend) setStep("email");
      }
    } catch {
      say(OFFLINE);
      if (!resend) setStep("email");
    } finally {
      setBusy(false);
    }
  }

  async function verify(c) {
    if (busy || !/^\d{6}$/.test(c)) return;
    setBusy(true);
    try {
      const { res, err, d } = await post("/onboard/verify", { email: flow.email, code: c });
      const href = d && typeof d.checkoutUrl === "string" ? d.checkoutUrl : "";
      if (res.ok && /^https?:\/\//i.test(href)) {
        const address = typeof d.address === "string" && d.address ? d.address : `${flow.subdomain}.looqstore.com`;
        patch({ address, checkoutUrl: href });
        setCode("");
        say("You're verified!", { kind: "done", address, href });
        setStep("done");
      } else if (res.status === 400 && err.code === "invalid_code") {
        const left = err.details?.attemptsLeft;
        say(left === 0 ? "That code isn't right and you're out of tries. Request a new code." : typeof left === "number" ? `That code isn't right. You have ${left} ${left === 1 ? "try" : "tries"} left.` : "That code isn't right. Check it and try again.");
        if (left === 0) patch({ resendAt: 0 });
        setCode("");
      } else if (res.status === 410 || err.code === "code_expired") {
        say("That code has expired. Tap Resend code and I'll send a fresh one.");
        patch({ resendAt: 0 });
        setCode("");
      } else {
        const p = commonProblem(res, err, "tries");
        say(p.text, p.link ? { link: p.link } : undefined);
        setCode("");
      }
    } catch {
      say(OFFLINE);
    } finally {
      setBusy(false);
    }
  }

  function changeEmail() {
    say("Sure. What's the right email?");
    setCode("");
    setStep("email");
  }

  /* ----- keyboard ----- */

  const onKeyDown = (e) => {
    if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
    if (e.key !== "Tab" || !sheet || !panel.current) return; // the phone sheet traps Tab; the desktop card doesn't
    const nodes = [...panel.current.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
    if (!nodes.length) return;
    const a = document.activeElement;
    if (e.shiftKey && (a === nodes[0] || a === panel.current)) { e.preventDefault(); nodes[nodes.length - 1].focus(); }
    else if (!e.shiftKey && a === nodes[nodes.length - 1]) { e.preventDefault(); nodes[0].focus(); }
  };

  if (!open) return null;

  const lastMsg = messages[messages.length - 1];
  const chips = !busy && lastMsg?.role === "assistant" && lastMsg.suggestions?.length ? lastMsg.suggestions : [];
  const inFlow = step !== "chat" && step !== "done";

  return (
    <>
      {sheet && <motion.div className="fixed inset-0 z-[69] bg-ink/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : 0.2 }} onClick={onClose} aria-hidden="true" />}
      <motion.div
        ref={panel}
        role="dialog"
        aria-label="looq helper"
        aria-modal={sheet ? "true" : undefined}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        initial={reduced ? false : sheet ? { y: "100%" } : { opacity: 0, y: 14, scale: 0.98 }}
        animate={sheet ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }}
        transition={reduced ? { duration: 0 } : sheet ? { type: "spring", stiffness: 380, damping: 38 } : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        style={sheet ? undefined : { right: "max(1.25rem, env(safe-area-inset-right))", bottom: "calc(max(1rem, env(safe-area-inset-bottom)) + 4.25rem)" }}
        className="fixed inset-x-0 bottom-0 z-[70] flex h-[85dvh] flex-col overflow-hidden rounded-t-[24px] border border-border bg-white font-inter text-ink shadow-[0_-10px_50px_rgba(0,0,0,.18)] outline-none sm:inset-x-auto sm:h-[min(560px,calc(100dvh-6.5rem))] sm:w-[380px] sm:rounded-[22px] sm:shadow-[0_24px_70px_-12px_rgba(0,0,0,.35)]"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-1.5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-white" aria-hidden="true"><WavingHand size={18} /></span>
            <div>
              <h2 className="text-[15px] font-extrabold leading-4 tracking-[-0.01em]">looq helper</h2>
              <p className="text-[12px] leading-4 text-ink-muted">Free · no password needed</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close helper" className="grid h-11 w-11 place-items-center rounded-full text-ink-muted transition-colors hover:bg-tile hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"><X size={20} aria-hidden="true" /></button>
        </header>

        <div ref={log} role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversation" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4">
          {messages.map((m) => <Bubble key={m.id} m={m} price={price} pinned={step === "done"} />)}
          {busy && (
            <div className="flex" role="status" aria-label="looq helper is typing">
              <span className="inline-flex items-center gap-1 rounded-[16px] rounded-bl-md bg-tile px-4 py-3.5" aria-hidden="true">
                {[0, 150, 300].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-ink-muted/70 motion-reduce:animate-none" style={{ animationDelay: `${d}ms` }} />)}
              </span>
            </div>
          )}
          {chips.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {chips.map((s) => <button key={s} type="button" onClick={() => onChip(s)} className="min-h-[44px] rounded-pill border border-border bg-white px-4 py-2 text-left text-[14px] font-semibold leading-5 text-ink transition hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">{s}</button>)}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-border bg-white px-3 pt-3" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 0.5rem)" }}>
          {step === "chat" && <ChatInput onSend={sendChat} busy={busy} />}
          {step === "storeName" && <TextStep key="sn" label="Store name" placeholder="Mira Studio" autoComplete="organization" initial={flow.storeName} maxLength={80} validate={(v) => (v.trim().length < 2 ? "Use at least 2 characters." : "")} onSubmit={(v) => onStoreName(v.trim())} busy={busy} />}
          {step === "subdomain" && <SubdomainStep key="sd" initial={flow.subdomain} onSubmit={onSubdomain} busy={busy} />}
          {step === "yourName" && <TextStep key="yn" label="Your name" placeholder="Asha Rao" autoComplete="name" initial={flow.name} maxLength={100} validate={(v) => (v.trim() ? "" : "Tell me your name.")} onSubmit={(v) => onName(v.trim())} busy={busy} />}
          {step === "email" && <TextStep key="em" label="Your email" type="email" placeholder="you@example.com" autoComplete="email" inputMode="email" initial={flow.email} maxLength={254} validate={(v) => (EMAIL.test(v.trim()) ? "" : "That doesn't look like an email address.")} onSubmit={(v) => onEmail(v.trim())} busy={busy} />}
          {step === "otp" && <OtpStep code={code} setCode={setCode} onVerify={verify} resendAt={flow.resendAt} masked={flow.masked} onResend={() => send(flow, true)} onChange={changeEmail} busy={busy} />}
          {step === "done" && (
            <div className="space-y-1">
              <a href={flow.checkoutUrl} data-focus className={bigBtn}>Pay and open my shop <ArrowRight size={18} weight="bold" aria-hidden="true" /></a>
              <button type="button" onClick={() => setStep("chat")} className={linkBtn}>Ask a question instead</button>
            </div>
          )}
          {inFlow && <button type="button" onClick={cancelFlow} disabled={busy} className={linkBtn}>Cancel and ask a question</button>}
        </div>
      </motion.div>
    </>
  );
}

/* ---------- messages ---------- */

function Bubble({ m, price, pinned }) {
  const mine = m.role === "user";
  const base = "max-w-[86%] whitespace-pre-wrap break-words rounded-[16px] px-3.5 py-2.5 text-[15px] leading-[22px]";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div className={`${base} ${mine ? "rounded-br-md bg-ink text-white" : "rounded-bl-md bg-tile text-ink"}`}>
        <span className="sr-only">{mine ? "You: " : "looq helper: "}</span>
        {m.kind === "done" ? <Done m={m} price={price} pinned={pinned} /> : m.content}
        {m.link && <a href={m.link.href} className="mt-2 block min-h-[44px] rounded-pill bg-ink px-4 py-3 text-center text-[14px] font-semibold text-white hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">{m.link.label}</a>}
      </div>
    </div>
  );
}

function Done({ m, price, pinned }) {
  return (
    <>
      <p>Your address <strong className="break-all">{m.address}</strong> is held for you. Pay{" "}
        {price === undefined ? "…" : price ? (
          <>
            {typeof price.compareAt === "number" && price.compareAt > price.price && <s className="text-ink-muted">{money(price.symbol || "", price.compareAt)}</s>}{" "}
            <strong>{money(price.symbol || "", price.price)}</strong>
          </>
        ) : "the first month"}{" "}
        to open your shop — we create it the moment payment goes through.
      </p>
      {price?.offer?.label && <p className="mt-1.5 inline-block rounded-pill bg-white px-2.5 py-0.5 text-[12px] font-semibold text-accent">{price.offer.label}</p>}
      {!pinned && <a href={m.href} className="mt-3 flex h-12 items-center justify-center gap-2 rounded-pill bg-ink px-5 text-[15px] font-semibold text-white hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">Pay and open my shop <ArrowRight size={18} weight="bold" aria-hidden="true" /></a>}
    </>
  );
}

/* ---------- composers (the inline inputs at the bottom) ---------- */

function ChatInput({ onSend, busy }) {
  const [v, setV] = useState("");
  const submit = (e) => { e.preventDefault(); if (!v.trim() || busy) return; onSend(v); setV(""); };
  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <input data-focus value={v} onChange={(e) => setV(e.target.value)} maxLength={MAX_LEN} placeholder="Ask about looq store…" aria-label="Your message" autoComplete="off" enterKeyHint="send" className={field} />
      <button type="submit" disabled={busy || !v.trim()} aria-label="Send" className={sendBtn}>{busy ? <SpinnerGap size={20} className="animate-spin" aria-hidden="true" /> : <ArrowUp size={20} weight="bold" aria-hidden="true" />}</button>
    </form>
  );
}

function TextStep({ label, type = "text", placeholder, autoComplete, inputMode, initial, maxLength, validate, onSubmit, busy }) {
  const [v, setV] = useState(initial || "");
  const [err, setErr] = useState("");
  const id = `helper-${label.replace(/\W+/g, "-").toLowerCase()}`;
  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    const msg = validate(v);
    if (msg) { setErr(msg); return; }
    onSubmit(v);
  };
  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold">{label}</label>
      <div className="flex items-center gap-2">
        <input id={id} data-focus type={type} value={v} onChange={(e) => { setV(e.target.value); setErr(""); }} placeholder={placeholder} autoComplete={autoComplete} inputMode={inputMode} maxLength={maxLength} autoCapitalize={type === "email" ? "none" : undefined} spellCheck={false} aria-invalid={!!err} aria-describedby={err ? `${id}-err` : undefined} className={`${field} ${err ? "!border-danger" : ""}`} />
        <button type="submit" disabled={busy} aria-label="Next" className={sendBtn}>{busy ? <SpinnerGap size={20} className="animate-spin" aria-hidden="true" /> : <ArrowRight size={20} weight="bold" aria-hidden="true" />}</button>
      </div>
      <p id={`${id}-err`} role="alert" className="min-h-[20px] pt-1 text-[13px] leading-5 text-danger">{err}</p>
    </form>
  );
}

function SubdomainStep({ initial, onSubmit, busy }) {
  const [v, setV] = useState(initial || "");
  const [check, setCheck] = useState({ state: "idle" }); // idle | checking | free | taken | error
  const [err, setErr] = useState("");
  const seq = useRef(0);
  const slug = cleanSlug(v);

  // debounced availability check, the same endpoint and answers as the sign-up form
  useEffect(() => {
    seq.current += 1;
    const mine = seq.current;
    if (slug.length < 3) { setCheck({ state: "idle" }); return undefined; }
    setCheck({ state: "checking" });
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/api/platform/subdomain-check?name=${encodeURIComponent(slug)}`, { signal: ctrl.signal, credentials: "omit" });
        const d = unwrap(await res.json().catch(() => null));
        if (mine !== seq.current) return;
        if (!res.ok || !d || typeof d.available !== "boolean") { setCheck({ state: "error" }); return; }
        setCheck(d.available ? { state: "free", slug: d.slug || slug } : { state: "taken", slug: d.slug || slug, suggestion: d.suggestion });
      } catch (e) {
        if (e?.name !== "AbortError" && mine === seq.current) setCheck({ state: "error" });
      }
    }, 400);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [slug]);

  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    if (slug.length < 3) { setErr("Use at least 3 letters or numbers."); return; }
    if (check.state === "taken") { setErr("That address is taken. Pick another one."); return; }
    onSubmit(slug);
  };

  let status = null;
  if (check.state === "checking") status = <span className="text-ink-muted">Checking…</span>;
  else if (check.state === "free") status = <span className="font-semibold text-success">✓ {check.slug}.looqstore.com is free</span>;
  else if (check.state === "taken") status = <span className="text-danger">Taken{check.suggestion ? <> · try <button type="button" onClick={() => { setV(slugify(check.suggestion)); setErr(""); }} className="font-semibold underline underline-offset-2 hover:text-ink">{check.suggestion}</button></> : "."}</span>;
  else if (check.state === "error") status = <span className="text-ink-muted">Couldn't check this right now. You can continue; we check again before sending your code.</span>;
  else if (v && slug.length < 3) status = <span className="text-ink-muted">Use at least 3 letters or numbers.</span>;

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="helper-address" className="mb-1.5 block text-[13px] font-semibold">Shop address</label>
      <div className="flex items-center gap-2">
        <div className={`flex h-11 min-w-0 flex-1 items-center rounded-tile border bg-white transition-colors focus-within:border-ink ${check.state === "taken" || err ? "border-danger" : "border-border"}`}>
          <input id="helper-address" data-focus value={v} onChange={(e) => { setV(slugify(e.target.value)); setErr(""); }} placeholder="mira-studio" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" aria-describedby="helper-address-status" className="h-full min-w-0 flex-1 rounded-l-tile bg-transparent pl-3.5 text-[16px] text-ink outline-none placeholder:text-ink-muted/60" />
          <span className="shrink-0 select-none pr-3 text-[14px] text-ink-muted">.looqstore.com</span>
        </div>
        <button type="submit" disabled={busy} aria-label="Next" className={sendBtn}><ArrowRight size={20} weight="bold" aria-hidden="true" /></button>
      </div>
      <p id="helper-address-status" aria-live="polite" className="min-h-[20px] pt-1 text-[13px] leading-5">{err ? <span role="alert" className="text-danger">{err}</span> : status}</p>
    </form>
  );
}

function OtpStep({ code, setCode, onVerify, resendAt, masked, onResend, onChange, busy }) {
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, Math.ceil((resendAt - now) / 1000));
  useEffect(() => {
    if (left <= 0) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [left > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setNow(Date.now()); }, [resendAt]);

  const onInput = (e) => {
    const v = e.target.value.replace(/\D/g, "").slice(0, 6);
    setCode(v);
    if (v.length === 6) onVerify(v);
  };
  const submit = (e) => { e.preventDefault(); onVerify(code); };
  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="helper-code" className="mb-1.5 block text-[13px] font-semibold">6-digit code{masked ? <span className="font-normal text-ink-muted"> sent to {masked}</span> : null}</label>
      <div className="flex items-center gap-2">
        <input id="helper-code" data-focus value={code} onChange={onInput} inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" maxLength={6} placeholder="••••••" spellCheck={false} aria-label="6-digit code" className={`${field} text-center font-mono text-[22px] tracking-[0.5em]`} />
        <button type="submit" disabled={busy || code.length !== 6} aria-label="Verify code" className={sendBtn}>{busy ? <SpinnerGap size={20} className="animate-spin" aria-hidden="true" /> : <ArrowRight size={20} weight="bold" aria-hidden="true" />}</button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <button type="button" onClick={onResend} disabled={busy || left > 0} className={linkBtn}>{left > 0 ? `Resend code in ${left}s` : "Resend code"}</button>
        <button type="button" onClick={onChange} disabled={busy} className={linkBtn}>Change email</button>
      </div>
    </form>
  );
}
