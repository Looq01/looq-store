import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, CheckCircle, SpinnerGap, X } from "@phosphor-icons/react";
import { API_URL, SUPPORT_EMAIL, useMedia } from "./lib";
import { SignupForm, unwrap } from "./Signup";
import { closeOverlay, getServerState, getState, lastShop, openLogin, openSignup, rememberShop, subscribe } from "./signupStore";
import { ease } from "./ui";
import { GoogleButton, OrDivider } from "./GoogleButton";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Modal shell: portal, dimmed blurred backdrop, focus trap, Esc and backdrop click close, scroll lock, focus returns to the trigger.
 *  A centred card on desktop, a bottom sheet on phones. */
function Modal({ open, labelledBy, trigger, onClose, children }) {
  const reduced = useReducedMotion();
  const sheet = useMedia("(max-width: 639px)");
  const panel = useRef(null);
  const prev = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    prev.current = trigger || document.activeElement;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    const t = setTimeout(() => {
      const el = panel.current;
      if (!el || el.contains(document.activeElement)) return;
      (el.querySelector("[data-autofocus]") || el.querySelector("input") || el.querySelector(FOCUSABLE) || el).focus();
    }, 40);
    // the content swaps (email <-> Google, the done screen, "message sent"): the focused button disappears and focus would fall to <body>
    let mo;
    const refocus = () => {
      const el = panel.current;
      if (!el || el.contains(document.activeElement)) return;
      (el.querySelector("#overlay-title[tabindex]") || el.querySelector("[data-autofocus]") || el.querySelector(FOCUSABLE) || el).focus();
    };
    const t2 = setTimeout(() => { if (panel.current) { mo = new MutationObserver(() => setTimeout(refocus, 0)); mo.observe(panel.current, { childList: true, subtree: true }); } }, 60);
    const esc = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", esc, true);
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
      mo?.disconnect();
      window.removeEventListener("keydown", esc, true);
      root.style.overflow = before;
      const el = prev.current;
      if (el && el.isConnected) el.focus({ preventScroll: true });
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const onKeyDown = (e) => {
    if (e.key !== "Tab" || !panel.current) return;
    const nodes = [...panel.current.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
    if (!nodes.length) { e.preventDefault(); panel.current.focus(); return; }
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const a = document.activeElement;
    if (e.shiftKey && (a === first || a === panel.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  };

  const dur = reduced ? 0 : 0.22;
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center font-inter text-ink sm:items-center sm:p-5" onKeyDown={onKeyDown}>
          <motion.div className="absolute inset-0 bg-ink/45 backdrop-blur-[6px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: dur }} onClick={onClose} aria-hidden="true" />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelledBy}
            tabIndex={-1}
            initial={sheet ? { y: reduced ? 0 : "100%" } : { opacity: 0, y: reduced ? 0 : 16, scale: reduced ? 1 : 0.98 }}
            animate={sheet ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }}
            exit={sheet ? { y: reduced ? 0 : "100%" } : { opacity: 0, y: reduced ? 0 : 10, scale: reduced ? 1 : 0.985 }}
            transition={reduced ? { duration: 0 } : sheet ? { type: "spring", stiffness: 380, damping: 38 } : { duration: 0.28, ease }}
            style={sheet ? { paddingBottom: "calc(env(safe-area-inset-bottom) + 1.25rem)" } : undefined}
            className="relative flex max-h-[92dvh] w-full flex-col rounded-t-[28px] bg-white px-5 pt-3 shadow-[0_-10px_50px_rgba(0,0,0,.18)] outline-none sm:max-h-[min(92dvh,860px)] sm:max-w-[500px] sm:rounded-[24px] sm:px-8 sm:pb-8 sm:pt-8 sm:shadow-[0_30px_90px_-20px_rgba(0,0,0,.4)]"
          >
            <span className="mx-auto mb-3 h-1.5 w-10 shrink-0 rounded-pill bg-border sm:hidden" aria-hidden="true" />
            <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-ink-muted transition-colors hover:bg-tile hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink sm:right-4 sm:top-4"><X size={20} /></button>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-0.5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ---------- log in ---------- */

const hy = (s) => s.toLowerCase().replace(/[\s_]+/g, "-");
const cleanSlug = (s) => hy(s).replace(/[^a-z0-9-]+/g, "").replace(/^-+|-+$/g, "").slice(0, 40);
const typedSlug = (s) => hy(s).replace(/[^a-z0-9-]+/g, "").replace(/^-+/, "").slice(0, 40);

function LoginForm() {
  const [value, setValue] = useState(() => typedSlug(lastShop()));
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  const [pending, setPending] = useState(false);
  const slug = cleanSlug(value);
  const valid = slug.length >= 3;

  async function submit(e, viaGoogle = false) {
    e?.preventDefault?.();
    if (pending) return;
    if (!valid) { setMissing(false); setError("Use 3 to 40 letters, numbers or hyphens."); return; }
    setPending(true); setError(""); setMissing(false);
    let exists = true; // if the check can't be done, go to the admin anyway
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(`${API_URL}/api/platform/subdomain-check?name=${encodeURIComponent(slug)}`, { signal: ctrl.signal });
      clearTimeout(timer);
      const d = unwrap(await res.json().catch(() => null));
      if (res.ok && d && d.available === true) exists = false;
    } catch { /* offline or slow: carry on */ }
    if (!exists) { setPending(false); setMissing(true); setError("No shop at that address. Check the spelling or"); return; }
    rememberShop(slug);
    const admin = `https://${slug}-admin.looqstore.com`;
    window.location.assign(viaGoogle ? `${admin}/api/auth/google/start?${new URLSearchParams({ app: "admin", redirect: "/?signin=google" })}` : `${admin}/`);
  }

  return (
    <div>
      <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent-strong">Shop owners</p>
      <h2 id="overlay-title" tabIndex={-1} className="mt-1 pr-10 text-[28px] font-extrabold leading-tight tracking-[-0.03em] outline-none sm:text-[32px]">Go to your shop admin</h2>
      <p className="mt-2 text-[15px] leading-6 text-ink-muted">Enter your shop address and we'll take you to your admin sign-in.</p>
      <form onSubmit={submit} noValidate className="mt-6">
        <label htmlFor="login-shop" className="mb-1.5 block text-[14px] font-semibold text-ink">Your shop address<span className="text-accent-strong" aria-hidden="true"> *</span></label>
        <div className={`flex h-12 items-center rounded-tile border bg-white transition-colors focus-within:border-ink ${error ? "border-danger" : "border-border"}`}>
          <input id="login-shop" data-autofocus value={value} onChange={(e) => { setValue(typedSlug(e.target.value)); setError(""); setMissing(false); }} placeholder="mira-studio" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" aria-invalid={!!error} aria-describedby="login-hint" className="h-full min-w-0 flex-1 rounded-l-tile bg-transparent pl-4 text-[16px] text-ink outline-none placeholder:text-ink-muted/60" />
          <span className="shrink-0 select-none pr-4 text-[15px] text-ink-muted">.looqstore.com</span>
        </div>
        <p id="login-hint" aria-live="polite" className="mt-1.5 min-h-[20px] text-[13px] leading-5">
          {error ? (
            <span className="text-danger">{error}{missing && <> <button type="button" onClick={(e) => openSignup(e.currentTarget)} className="font-semibold underline underline-offset-2 hover:text-ink">get started</button>.</>}</span>
          ) : valid ? <span className="text-ink-muted">Opens {slug}-admin.looqstore.com</span> : null}
        </p>
        <button type="submit" disabled={pending} className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-accent px-6 text-[15px] font-semibold text-ink transition hover:bg-accent/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">
          {pending ? <><SpinnerGap size={18} className="animate-spin" aria-hidden="true" /> Checking…</> : <>Go to admin <ArrowRight size={18} weight="bold" aria-hidden="true" /></>}
        </button>
        <div className="mt-4 space-y-4">
          <OrDivider />
          <GoogleButton onClick={() => submit(null, true)} disabled={pending}>Continue with Google</GoogleButton>
        </div>
        <p className="mt-4 text-center text-[14px] text-ink-muted">New here? <button type="button" onClick={(e) => openSignup(e.currentTarget)} className="font-semibold text-ink underline underline-offset-2 hover:text-accent-strong">Get started</button></p>
      </form>
    </div>
  );
}


/* ---------- contact us ---------- */

const TOPICS = [["general", "General question"], ["sales", "Sales & pricing"], ["support", "Help with my shop"], ["partnership", "Partnership"], ["press", "Press"]];
const MAX_MSG = 4000;
const MIN_MSG = 10;
const cField = "w-full rounded-tile border bg-white px-4 text-[16px] text-ink outline-none transition-colors placeholder:text-ink-muted/60 focus:border-ink";
const cLabel = "mb-1.5 block text-[14px] font-semibold text-ink";

function ContactForm({ topic: initialTopic }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState(TOPICS.some((t) => t[0] === initialTopic) ? initialTopic : "general");
  const [message, setMessage] = useState("");
  const [trap, setTrap] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [sent, setSent] = useState(null);
  const errRef = useRef(null);
  const fail = (msg) => { setError(msg); setTimeout(() => errRef.current?.focus(), 0); }; // the error summary takes focus so it is read out
  const len = message.trim().length;
  const ready = name.trim().length > 0 && /\S+@\S+\.\S+/.test(email.trim()) && len >= MIN_MSG && len <= MAX_MSG;
  const fe = (k) => (fieldErrors[k] && fieldErrors[k][0]) || "";

  async function submit(e) {
    e.preventDefault();
    if (pending) return;
    const local = {};
    if (!name.trim()) local.name = ["Tell us your name."];
    if (!/\S+@\S+\.\S+/.test(email.trim())) local.email = ["Enter a valid email address."];
    if (len < MIN_MSG) local.message = [`Write at least ${MIN_MSG} characters.`];
    if (len > MAX_MSG) local.message = [`Keep it under ${MAX_MSG} characters.`];
    if (Object.keys(local).length) { setFieldErrors(local); fail("Please check the highlighted fields."); return; }
    setPending(true); setError(""); setFieldErrors({});
    try {
      const res = await fetch(`${API_URL}/api/platform/contact`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), topic, message: message.trim(), website: trap }),
      });
      const j = await res.json().catch(() => null);
      if (res.ok && j && j.ok) { setSent({ name: name.trim(), email: email.trim() }); return; }
      const err = j?.error || {};
      if (res.status === 422 && err.details?.fieldErrors) { setFieldErrors(err.details.fieldErrors); fail("Please check the highlighted fields."); }
      else if (res.status === 429) fail("Too many messages from this network. Try again in an hour.");
      else if (res.status === 503) fail(err.message || "Contact is unavailable right now. Please try again later.");
      else fail(err.message || `Something went wrong. Email us at ${SUPPORT_EMAIL}.`);
    } catch {
      fail(`Couldn't reach looq store. Email us at ${SUPPORT_EMAIL}.`);
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <div className="text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success/10 text-success"><CheckCircle size={32} weight="fill" aria-hidden="true" /></span>
        <h2 id="overlay-title" className="mt-4 text-[28px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[32px]">Message sent</h2>
        <p className="mt-3 text-[15px] leading-6 text-ink-muted">Thanks, {sent.name}. We'll reply to <span className="break-all font-semibold text-ink">{sent.email}</span>, usually within a day.</p>
        <button type="button" data-autofocus onClick={closeOverlay} className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-pill bg-accent px-6 text-[15px] font-semibold text-ink transition hover:bg-accent/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">Close</button>
      </div>
    );
  }
  return (
    <div>
      <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent-strong">Contact us</p>
      <h2 id="overlay-title" tabIndex={-1} className="mt-1 pr-10 text-[28px] font-extrabold leading-tight tracking-[-0.03em] outline-none sm:text-[32px]">How can we help?</h2>
      <p className="mt-2 text-[15px] leading-6 text-ink-muted">Write to us and we'll reply by email.</p>
      <form onSubmit={submit} noValidate className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="c-name" className={cLabel}>Name<span className="text-accent-strong" aria-hidden="true"> *</span></label>
            <input id="c-name" data-autofocus className={`${cField} h-12 ${fe("name") ? "!border-danger" : "border-border"}`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Asha Rao" autoComplete="name" maxLength={100} aria-invalid={!!fe("name")} aria-describedby={fe("name") ? "c-name-err" : undefined} />
            {fe("name") && <p id="c-name-err" className="mt-1 text-[13px] text-danger">{fe("name")}</p>}
          </div>
          <div>
            <label htmlFor="c-email" className={cLabel}>Email<span className="text-accent-strong" aria-hidden="true"> *</span></label>
            <input id="c-email" type="email" className={`${cField} h-12 ${fe("email") ? "!border-danger" : "border-border"}`} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" aria-invalid={!!fe("email")} aria-describedby={fe("email") ? "c-email-err" : undefined} />
            {fe("email") && <p id="c-email-err" className="mt-1 text-[13px] text-danger">{fe("email")}</p>}
          </div>
        </div>
        <div>
          <label htmlFor="c-topic" className={cLabel}>Topic</label>
          <select id="c-topic" value={topic} onChange={(e) => setTopic(e.target.value)} className={`${cField} h-12 border-border`}>
            {TOPICS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="c-message" className={cLabel}>Message<span className="text-accent-strong" aria-hidden="true"> *</span></label>
          <textarea id="c-message" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="What would you like to know?" maxLength={MAX_MSG + 200} aria-invalid={!!fe("message")} aria-describedby="c-count" className={`${cField} resize-none py-3 leading-6 ${fe("message") ? "!border-danger" : "border-border"}`} />
          <p id="c-count" className={`mt-1 text-[13px] ${fe("message") || len > MAX_MSG ? "text-danger" : "text-ink-muted"}`}>
            {fe("message") || (len < MIN_MSG ? `${len}/${MAX_MSG} · at least ${MIN_MSG} characters` : `${len}/${MAX_MSG}`)}
          </p>
        </div>
        {/* honeypot: people never see or fill it */}
        <div aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
          <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></label>
        </div>
        <div ref={errRef} tabIndex={-1} role="alert" aria-live="assertive" className="outline-none">
          {error && <p className="rounded-tile border border-danger/30 bg-danger/5 px-4 py-3 text-[14px] leading-5 text-danger">{error}</p>}
        </div>
        <button type="submit" disabled={pending} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-accent px-6 text-[15px] font-semibold text-ink transition hover:bg-accent/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">
          {pending ? <><SpinnerGap size={18} className="animate-spin" aria-hidden="true" /> Sending…</> : <>Send message <ArrowRight size={18} weight="bold" aria-hidden="true" /></>}
        </button>
        <p className="text-center text-[13px] leading-5 text-ink-muted">Or email <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-ink underline underline-offset-2">{SUPPORT_EMAIL}</a></p>
      </form>
    </div>
  );
}

/** Renders the sign-up / log-in / contact overlay. Mount once (App does). Open it with openSignup() / openLogin() from signupStore. */
export default function OverlayHost() {
  const { kind, trigger, topic } = useSyncExternalStore(subscribe, getState, getServerState);
  const [mounted, setMounted] = useState(false);
  const last = useRef("signup");
  useEffect(() => {
    setMounted(true);
    // back from a Google sign-up that didn't finish: reopen sign-up, which explains what happened
    const q = new URLSearchParams(window.location.search);
    if (q.has("signup_error")) openSignup();
    // "Log in" links work before the page's script has loaded: they go to ?login=1, which opens the box here
    else if (q.has("login")) { openLogin(); q.delete("login"); window.history.replaceState(null, "", window.location.pathname + (q.toString() ? `?${q}` : "") + window.location.hash); }
  }, []);
  if (kind) last.current = kind;
  if (!mounted) return null; // nothing on the server and on the first client render, so hydration matches
  const shown = kind || last.current;
  return createPortal(
    <Modal open={!!kind} labelledBy="overlay-title" trigger={trigger} onClose={closeOverlay}>
      {shown === "login" ? <LoginForm key="login" /> : shown === "contact" ? <ContactForm key="contact" topic={topic} /> : <SignupForm key="signup" modal />}
    </Modal>,
    document.body,
  );
}
