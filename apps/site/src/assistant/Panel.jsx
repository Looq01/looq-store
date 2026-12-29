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
const KEY = "looq-store:helper:v2";

const CREATE = "Create my shop";
const RETRY = "Try again";
const QUICK = [CREATE, "How much does it cost?", "How do orders work?", "Can I self-host?"];
const GREETING = "Hi! I'm the looq helper. Ask me anything about looq store, or I can open your shop with you right here. It takes about two minutes, and you never need a password.";
const NO_PASSWORD = "No password needed here. After paying you're signed in automatically, and you can set a password later.";

const field = "h-11 w-full min-w-0 rounded-tile border border-border bg-white px-3.5 text-[16px] text-ink outline-none transition-colors placeholder:text-ink-muted/60 focus:border-ink";
const sendBtn = "grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-ink transition hover:bg-accent/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40";
const bigBtn = "inline-flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-accent px-6 text-[15px] font-semibold text-ink transition hover:bg-accent/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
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

const SESSION_TTL = 15 * 60 * 1000; // after this long with no activity the chat starts fresh
const greeting = () => [{ id: "greeting", role: "assistant", local: true, content: GREETING, suggestions: QUICK }];

function load() {
  try {
    const j = JSON.parse(window.sessionStorage.getItem(KEY) || "null");
    if (!j || !Array.isArray(j.messages) || !j.messages.length) return null;
    if (Date.now() - (j.ts || 0) <= SESSION_TTL) return j;
    // gone cold: keep only a shop that's reserved and still waiting to be paid for; otherwise start over
    if (j.flow?.checkoutUrl && j.flow?.address && j.step === "done") return { stale: true, flow: j.flow };
    return null;
  } catch { /* corrupt or blocked: start fresh */ }
  return null;
}
function save(data) {
  try { window.sessionStorage.setItem(KEY, JSON.stringify({ ...data, ts: Date.now() })); } catch { /* storage blocked: fine */ }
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
  const s0 = saved.current;
  // a cold session that still has a reserved shop: welcome the owner back straight to paying for it
  const resume0 = s0?.stale
    ? [{ id: "wb", role: "assistant", local: true, content: `Welcome back! Your shop ${s0.flow.address} is still reserved. Tap below to pay and open it, or ask me anything.`, kind: "done", address: s0.flow.address, href: s0.flow.checkoutUrl }]
    : s0?.messages;
  const [messages, setMessages] = useState(() => resume0 || greeting());
  const [step, setStep] = useState(s0?.stale ? "done" : s0?.step || "chat");
  const [flow, setFlow] = useState(() => ({ ...INITIAL_FLOW, ...(s0?.stale ? { address: s0.flow.address, checkoutUrl: s0.flow.checkoutUrl } : s0?.flow || {}) }));
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState(""); // never persisted
  const [price, setPrice] = useState(undefined); // undefined = loading, null = unavailable
  const ref = useRef(messages);
  const lastText = useRef("");
  const activityAt = useRef(s0?.ts || Date.now()); // last time anything was said; drives the idle restart
  const wasOpen = useRef(open);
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
  useEffect(() => { save({ messages: messages.slice(-MAX_STORED), step, flow }); activityAt.current = Date.now(); }, [messages, step, flow]);

  // reopening after a long idle: don't resume a half-finished sign-up, start a clean chat
  useEffect(() => {
    if (open && !wasOpen.current && Date.now() - activityAt.current > SESSION_TTL && step !== "chat" && step !== "done") {
      setFlow({ ...INITIAL_FLOW });
      setCode("");
      setStep("chat");
      const g = [{ id: "greeting", role: "assistant", local: true, content: `It's been a while, so I've started fresh. ${GREETING}`, suggestions: QUICK }];
      ref.current = g;
      setMessages(g);
    }
    wasOpen.current = open;
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const inFlowNow = () => step !== "chat" && step !== "done";
  // "how to create", "sign me up", "create my store"… should begin the flow, not fetch a canned answer
  function wantsToStart(text) {
    const t = text.trim();
    if (!t || t.length > 48) return false;
    if (/^(create|sign\s?up|signup|get\s?started|start|begin|register)\b/i.test(t)) return true;
    if (/how (do i|to|can i|would i)\s+(create|sign\s?up|start|register|get\s?started|make|open|build)/i.test(t)) return true;
    if (/\b(create|make|open|start|set\s?up|build|launch|sign\s?up|register)\b/i.test(t) && /\b(shop|store|account|dukaan|site|website)\b/i.test(t)) return true;
    return false;
  }
  function sendChat(text) {
    if (!busy && wantsToStart(text)) { startFlow(text.trim().slice(0, 60)); return; }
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
    if (s === "Resend code") { userSays(s); resend(); return; }
    if (s === "Change email") { userSays(s); changeEmail(); return; }
    if (inFlowNow()) { onAnswer(s); return; }
    sendChat(s);
  }

  /* ----- the create-my-shop flow: a normal conversation, answered in the same message box ----- */

  const YES = /^(y|yes|yeah|yep|ok|okay|sure|haan?|ha|ji|done|go|use it|yes,? use it|perfect|great|fine)\b/i;
  const NO = /^(n|no|nope|nah|nahi|another|change|choose another|something else)\b/i;
  const QUESTION = /\?\s*$|^(what|how|why|when|where|which|who|can|could|is|are|do|does|will|should|kya|kaise|kitna|kitne|kab|kyun)\b/i;
  const STOP = /^(cancel|stop|quit|exit|never ?mind|band karo|rehne do)\b/i;
  const ASK = {
    storeName: "What's the name of your store?",
    subdomain: "What link would you like? Letters, numbers and dashes, like mira-studio.",
    yourName: "And what's your name?",
    email: "What's your email? I'll send a 6-digit code to confirm it.",
    otp: "Type the 6-digit code from the email here.",
  };
  const back = (st, f = flow) => (st === "confirmSub" ? `Shall I use ${f.subdomain}.looqstore.com for your shop?` : ASK[st]);
  // show the typing dots for a short, natural beat before each reply, so it reads like a person, not an instant script
  const TYPING_MS = 480;
  const go = (st, text, extra) => {
    setStep(st);
    if (!text) return;
    setBusy(true);
    window.setTimeout(() => { setBusy(false); say(text, extra); }, TYPING_MS);
  };

  function startFlow(label) {
    userSays(label || CREATE);
    setFlow({ ...INITIAL_FLOW });
    setCode("");
    setPrice(undefined);
    go("storeName", `Great, let's open your shop! It takes about two minutes, and there's no password to set. ${ASK.storeName}`);
  }
  function cancelFlow() {
    go("chat", "No problem. Ask me anything, or say \"create my shop\" when you're ready.", { suggestions: [CREATE, "How much does it cost?"] });
  }

  /** Checks a link and offers it (or a free alternative) for a yes/no. */
  async function offerSlug(wanted, f) {
    const slug = cleanSlug(slugify(wanted));
    if (slug.length < 3) { go("subdomain", "That link needs at least 3 letters or numbers. What would you like?"); return; }
    setBusy(true);
    let res = null;
    try {
      const r = await fetch(`${API_URL}/api/platform/subdomain-check?name=${encodeURIComponent(slug)}`, { credentials: "omit" });
      const d = unwrap(await r.json().catch(() => null));
      if (r.ok && d && typeof d.available === "boolean") res = d;
    } catch { /* checked again before the code is sent */ }
    setBusy(false);
    if (res && !res.available) {
      const alt = res.suggestion ? cleanSlug(res.suggestion) : "";
      if (alt) { patch({ subdomain: alt }); go("confirmSub", `${slug}.looqstore.com is already taken. How about ${alt}.looqstore.com?`, { suggestions: ["Yes, use it", "Choose another"] }); }
      else go("subdomain", `${slug}.looqstore.com is already taken. What else would you like?`);
      return;
    }
    const s2 = res?.slug ? cleanSlug(res.slug) : slug;
    patch({ subdomain: s2 });
    go("confirmSub", `${f.storeName ? "Lovely name! " : ""}Your shop link would be ${s2}.looqstore.com${res ? " and it's free" : ""}. Shall I use it?`, { suggestions: ["Yes, use it", "Choose another"] });
  }

  /** Every message typed while opening a shop comes here. */
  async function onAnswer(raw) {
    const t = raw.trim().slice(0, MAX_LEN);
    if (!t || busy) return;
    if (STOP.test(t)) { userSays(t); cancelFlow(); return; }
    if (step === "otp") {
      const digits = t.replace(/\D/g, "");
      if (/^\d{6}$/.test(digits) && digits.length === t.replace(/\s/g, "").length) { userSays("••••••"); verify(digits); return; }
      if (/resend|new code|again|nahi aaya|not (got|received)/i.test(t)) { userSays(t); resend(); return; }
      if (/change|wrong|different/i.test(t) && /mail/i.test(t)) { userSays(t); changeEmail(); return; }
    }
    if (looksSensitive(t)) {
      say("That looks like a password or card number, so I didn't send it. I will never ask for those, and you don't need a password to sign up.");
      return;
    }
    // a question in the middle: answer it, then pick up where we were
    if (QUESTION.test(t) && step !== "email") {
      lastText.current = t;
      add({ role: "user", content: t });
      await askServer();
      say(`Now, back to your shop: ${back(step).replace(/^./, (c) => c.toLowerCase())}`);
      return;
    }
    userSays(t);
    if (step === "storeName") {
      if (t.length < 2 || t.length > 60) { say("Store names need 2 to 60 characters. What should I call your store?"); return; }
      const f = { ...flow, storeName: t };
      patch({ storeName: t });
      await offerSlug(t, f);
    } else if (step === "confirmSub") {
      if (YES.test(t)) go("yourName", `${flow.subdomain}.looqstore.com it is. ${ASK.yourName}`);
      else if (NO.test(t)) go("subdomain", ASK.subdomain);
      else await offerSlug(t, flow);
    } else if (step === "subdomain") {
      await offerSlug(t, flow);
    } else if (step === "yourName") {
      const n = t.replace(/^(my name is|i am|i'm|mera naam|naam)\s+/i, "").replace(/\s+(hai|he)$/i, "").trim();
      if (n.length < 1 || n.length > 80) { say("What name should I put on your account?"); return; }
      patch({ name: n });
      go("email", `Nice to meet you, ${n.split(/\s+/)[0]}! ${ASK.email} ${NO_PASSWORD}`);
    } else if (step === "email") {
      const e = (t.match(/[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}/i) || [""])[0].toLowerCase();
      if (!EMAIL.test(e)) { say("That doesn't look like an email address. Could you type it again? Like you@example.com"); return; }
      const f = { ...flow, email: e };
      patch({ email: e });
      send(f, false);
    } else if (step === "otp") {
      say("The code is the 6 digits in the email we sent. Type just those digits here, or say \"resend\" for a new one.", { suggestions: ["Resend code", "Change email"] });
    }
  }

  function resend() {
    const wait = Math.ceil((flow.resendAt - Date.now()) / 1000);
    if (wait > 0) { say(`You can ask for a new code in ${wait} seconds.`); return; }
    send(flow, true);
  }

  /** Asks the server to e-mail a code (the first time, or again for "Resend"). */
  async function send(f, again) {
    if (busy) return;
    setBusy(true);
    try {
      const { res, err, d } = await post("/onboard/start", { storeName: f.storeName, subdomain: f.subdomain, name: f.name, email: f.email });
      if (res.ok && d && d.ok !== false) {
        const masked = typeof d.email === "string" && d.email ? d.email : f.email;
        patch({ masked, resendAt: Date.now() + (Number(d.resendAfter) > 0 ? Number(d.resendAfter) : 30) * 1000 });
        setCode("");
        go("otp", again ? `A new code is on its way to ${masked}.` : `I've sent a 6-digit code to ${masked}. Type it here when it arrives. If you can't see it, check your spam folder.`, { suggestions: ["Resend code", "Change email"] });
      } else if (res.status === 409 && err.code === "subdomain_taken") {
        const alt = err.details?.suggestion ? cleanSlug(err.details.suggestion) : "";
        if (alt) { patch({ subdomain: alt }); go("confirmSub", `Someone just took that link. How about ${alt}.looqstore.com?`, { suggestions: ["Yes, use it", "Choose another"] }); }
        else go("subdomain", "Someone just took that link. What else would you like?");
      } else if (res.status === 422) {
        go("email", "Something in those details doesn't look right. Could you type your email again?");
      } else {
        const p = commonProblem(res, err, "attempts");
        say(p.text, p.link ? { link: p.link } : undefined);
      }
    } catch {
      say(OFFLINE);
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
        say(left === 0 ? "That code isn't right and you're out of tries. Say \"resend\" for a new one." : typeof left === "number" ? `That code isn't right. You have ${left} ${left === 1 ? "try" : "tries"} left.` : "That code isn't right. Check it and try again.", { suggestions: ["Resend code", "Change email"] });
        if (left === 0) patch({ resendAt: 0 });
      } else if (res.status === 410 || err.code === "code_expired") {
        say("That code has expired. Say \"resend\" and I'll send a fresh one.", { suggestions: ["Resend code"] });
        patch({ resendAt: 0 });
      } else {
        const p = commonProblem(res, err, "tries");
        say(p.text, p.link ? { link: p.link } : undefined);
      }
    } catch {
      say(OFFLINE);
    } finally {
      setBusy(false);
    }
  }

  function changeEmail() {
    setCode("");
    go("email", "Sure. What's the right email?");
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
        className="fixed inset-x-0 bottom-0 z-[70] flex h-[85dvh] flex-col overflow-hidden rounded-t-[24px] border border-border bg-white font-inter text-ink shadow-[0_-10px_50px_rgba(0,0,0,.18)] outline-none sm:inset-x-auto sm:h-[min(560px,calc(100dvh-6.5rem))] sm:w-[min(380px,calc(100vw-2.5rem))] sm:rounded-[22px] sm:shadow-[0_24px_70px_-12px_rgba(0,0,0,.35)]"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-1.5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-ink" aria-hidden="true"><WavingHand size={18} /></span>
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
          {step !== "done" && <ChatInput key={step} onSend={inFlow ? onAnswer : sendChat} busy={busy} {...COMPOSER[step]} />}
          {step === "done" && (
            <div className="space-y-1">
              <a href={flow.checkoutUrl} data-focus className={bigBtn}>Pay and open my shop <ArrowRight size={18} weight="bold" aria-hidden="true" /></a>
              <button type="button" onClick={() => setStep("chat")} className={linkBtn}>Ask a question instead</button>
            </div>
          )}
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
        {m.link && <a href={m.link.href} className="mt-2 block min-h-[44px] rounded-pill bg-accent px-4 py-3 text-center text-[14px] font-semibold text-ink hover:bg-accent/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">{m.link.label}</a>}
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
      {price?.offer?.label && <p className="mt-1.5 inline-block rounded-pill bg-white px-2.5 py-0.5 text-[12px] font-semibold text-ink">{price.offer.label}</p>}
      {!pinned && <a href={m.href} className="mt-3 flex h-12 items-center justify-center gap-2 rounded-pill bg-accent px-5 text-[15px] font-semibold text-ink hover:bg-accent/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">Pay and open my shop <ArrowRight size={18} weight="bold" aria-hidden="true" /></a>}
    </>
  );
}

/* ---------- composers (the inline inputs at the bottom) ---------- */

const COMPOSER = {
  storeName: { placeholder: "Your store name…", autoComplete: "organization" },
  confirmSub: { placeholder: "Yes, or type another link…" },
  subdomain: { placeholder: "e.g. mira-studio", autoCapitalize: "none" },
  yourName: { placeholder: "Your name…", autoComplete: "name" },
  email: { placeholder: "you@example.com", type: "email", inputMode: "email", autoComplete: "email", autoCapitalize: "none" },
  otp: { placeholder: "6-digit code", inputMode: "numeric", autoComplete: "one-time-code" },
};

function ChatInput({ onSend, busy, placeholder = "Ask about looq store…", type = "text", inputMode, autoComplete = "off", autoCapitalize }) {
  const [v, setV] = useState("");
  const submit = (e) => { e.preventDefault(); if (!v.trim() || busy) return; onSend(v); setV(""); };
  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <input data-focus type={type} inputMode={inputMode} value={v} onChange={(e) => setV(e.target.value)} maxLength={MAX_LEN} placeholder={placeholder} aria-label="Your message" autoComplete={autoComplete} autoCapitalize={autoCapitalize} spellCheck={type === "email" ? false : undefined} enterKeyHint="send" className={field} />
      <button type="submit" disabled={busy || !v.trim()} aria-label="Send" className={sendBtn}>{busy ? <SpinnerGap size={20} className="animate-spin" aria-hidden="true" /> : <ArrowUp size={20} weight="bold" aria-hidden="true" />}</button>
    </form>
  );
}
