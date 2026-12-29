import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle, Eye, EyeSlash, EnvelopeSimple, SpinnerGap } from "@phosphor-icons/react";
import { API_URL } from "./lib";
import { openLogin, rememberShop } from "./signupStore";
import { GoogleButton, SIGNUP_ERRORS } from "./GoogleButton";

const MIN_PASSWORD = 10; // matches the server's rule
const NETWORK_ERROR = "Couldn't reach looq store. Try again in a minute.";

export const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 40);
export const cleanSlug = (s) => slugify(s).replace(/-+$/, "");

/** The API answers with the payload itself; tolerate a `{ data }` envelope too. */
export const unwrap = (j) => (j && typeof j === "object" && "data" in j && j.data && typeof j.data === "object" ? j.data : j);

const field = "h-12 w-full rounded-tile border border-border bg-white px-4 text-[16px] text-ink outline-none transition-colors placeholder:text-ink-muted/60 focus:border-ink";
const label = "mb-1.5 block text-[14px] font-semibold text-ink";

function Header() {
  return (
    <header className="border-b border-border bg-white">
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
        <a href="/" className="text-[20px] font-extrabold tracking-[-0.04em] text-ink">looq<span className="text-accent">.</span> <span className="font-semibold text-ink-muted">store</span></a>
        <a href="/" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink-muted hover:text-ink"><ArrowLeft size={16} /> Back to home</a>
      </div>
    </header>
  );
}

function Done({ result, email, H }) {
  const { storefrontUrl, adminUrl, verificationRequired } = result;
  const head = useRef(null);
  useEffect(() => { head.current?.focus(); }, []); // the form just disappeared: put focus on the new screen's heading
  if (verificationRequired) {
    // pay-first: nothing exists yet. The e-mail link leads to checkout; the shop is created once the payment is confirmed.
    const address = (() => { try { return new URL(storefrontUrl).host; } catch { return storefrontUrl; } })();
    return (
      <div className="text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ink/5 text-ink"><EnvelopeSimple size={30} weight="fill" aria-hidden="true" /></span>
        <H ref={head} tabIndex={-1} id="overlay-title" className="mt-4 text-[30px] font-extrabold leading-tight tracking-[-0.03em] outline-none sm:text-[34px]">Check your email</H>
        <p className="mt-3 text-[15px] leading-6 text-ink-muted">We sent a link to <span className="break-all font-semibold text-ink">{email}</span>. Open it to confirm your e-mail, then pay for your first month and your shop goes live.</p>
        <div className="mt-6 rounded-tile border border-border bg-tile/60 px-4 py-3 text-left">
          <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-muted">Held for you</p>
          <p className="mt-0.5 break-all text-[15px] font-semibold text-ink">{address}</p>
        </div>
        <p className="mt-4 text-[13px] text-ink-muted">No e-mail after a few minutes? Check your spam folder.</p>
      </div>
    );
  }
  return (
    <div className="text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success/10 text-success"><CheckCircle size={32} weight="fill" aria-hidden="true" /></span>
      <H ref={head} tabIndex={-1} id="overlay-title" className="mt-4 text-[30px] font-extrabold leading-tight tracking-[-0.03em] outline-none sm:text-[34px]">Your shop is ready</H>
      <p className="mt-3 text-[15px] leading-6 text-ink-muted">Sign in with the email and password you just chose. Then add your products from the admin: a Google Sheet, an Excel or CSV file, your Medusa store, or by hand.</p>
      <dl className="mt-6 space-y-3 text-left">
        {[["Your shop", storefrontUrl], ["Your admin", adminUrl]].map(([t, u]) => (
          <div key={t} className="rounded-tile border border-border bg-tile/60 px-4 py-3">
            <dt className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-muted">{t}</dt>
            <dd className="mt-0.5 break-all text-[15px] font-semibold"><a href={u} className="text-ink underline decoration-border underline-offset-2 hover:decoration-ink">{u}</a></dd>
          </div>
        ))}
      </dl>
      <a href={adminUrl} className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-ink px-6 text-[15px] font-semibold text-white transition hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">Open my admin <ArrowRight size={18} weight="bold" aria-hidden="true" /></a>
    </div>
  );
}

/** The sign-up form (and its success screen). Used by the /signup page (`modal` false) and by the sign-up overlay (`modal` true). */
export function SignupForm({ modal = false }) {
  const H = modal ? "h2" : "h1";
  const [notice, setNotice] = useState("");
  const [method, setMethod] = useState(null); // null = choose, "email" = show the email form
  const [storeName, setStoreName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [subTouched, setSubTouched] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [check, setCheck] = useState({ state: "idle" }); // idle | checking | free | taken | error
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [result, setResult] = useState(null);
  const seq = useRef(0);
  const errRef = useRef(null);
  const headRef = useRef(null);
  const pre = modal ? "m-" : "";
  const fail = (msg) => { setError(msg); setTimeout(() => errRef.current?.focus(), 0); }; // the error summary takes focus so it is read out

  // moving between "Google" and "email" removes the button that had focus: put it on the first field / the heading instead
  const firstMethod = useRef(true);
  useEffect(() => {
    if (firstMethod.current) { firstMethod.current = false; return; }
    if (method === "email") document.getElementById(`${pre}name`)?.focus(); else headRef.current?.focus();
  }, [method]); // eslint-disable-line react-hooks/exhaustive-deps

  // debounced availability check
  useEffect(() => {
    const slug = cleanSlug(subdomain);
    seq.current += 1;
    const mine = seq.current;
    if (slug.length < 3) { setCheck({ state: "idle" }); return undefined; }
    setCheck({ state: "checking" });
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/api/platform/subdomain-check?name=${encodeURIComponent(slug)}`, { signal: ctrl.signal });
        const j = await res.json().catch(() => null);
        if (mine !== seq.current) return;
        const d = unwrap(j);
        if (!res.ok || !d || typeof d.available !== "boolean") { setCheck({ state: "error" }); return; }
        setCheck(d.available ? { state: "free", slug: d.slug || slug } : { state: "taken", slug: d.slug || slug, suggestion: d.suggestion });
      } catch (e) {
        if (e?.name !== "AbortError" && mine === seq.current) setCheck({ state: "error" });
      }
    }, 400);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [subdomain]);

  const onStoreName = (v) => {
    setStoreName(v);
    if (!subTouched) setSubdomain(slugify(v));
  };
  const onSubdomain = (v) => { setSubTouched(true); setSubdomain(slugify(v)); };
  const pickSuggestion = (s) => { setSubTouched(true); setSubdomain(slugify(s)); };

  // came back from Google (or an expired e-mail link) with a problem: say what happened, then tidy the address bar
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const code = q.get("signup_error") || q.get("error");
    if (!code) return;
    setNotice(SIGNUP_ERRORS[code] || SIGNUP_ERRORS.google_failed);
    q.delete("signup_error"); q.delete("error");
    const rest = q.toString();
    window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
  }, []);

  const slug = cleanSlug(subdomain);
  const googleReady = storeName.trim().length >= 2 && slug.length >= 3 && check.state !== "taken";
  function googleSignup() {
    setError(""); setNotice(""); setFieldErrors({});
    if (storeName.trim().length < 2) { setFieldErrors({ storeName: ["Add a store name first."] }); document.getElementById(`${pre}storeName`)?.focus(); return; }
    if (slug.length < 3) { fail("Pick a shop address first (at least 3 letters or numbers)."); return; }
    if (check.state === "taken") { fail("That address is taken. Pick another one first."); return; }
    rememberShop(slug);
    window.location.assign(`${API_URL}/api/platform/google/start?${new URLSearchParams({ store: storeName.trim(), subdomain: slug })}`);
  }
  const canSubmit = !pending && storeName.trim().length >= 2 && slug.length >= 3 && name.trim() && /\S+@\S+\.\S+/.test(email) && password.length >= MIN_PASSWORD && check.state !== "taken";

  async function submit(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setPending(true); setError(""); setFieldErrors({});
    try {
      const res = await fetch(`${API_URL}/api/platform/tenants`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ storeName: storeName.trim(), subdomain: slug, name: name.trim(), email: email.trim(), password }),
      });
      const j = await res.json().catch(() => null);
      if (res.ok) {
        const d = unwrap(j);
        if (d?.storefrontUrl && (d?.adminUrl || d?.verificationRequired)) { setResult(d); rememberShop(slug); if (!modal) window.scrollTo(0, 0); } else fail("Something went wrong. Try again in a minute.");
      } else {
        const err = j?.error || {};
        if (err.code === "subdomain_taken") {
          const s = err.details?.suggestion;
          setCheck({ state: "taken", slug, suggestion: s });
          fail(s ? `That address is taken. Try ${s}.looqstore.com.` : "That address is taken. Try another one.");
        } else if (err.code === "validation_failed" && err.details?.fieldErrors) {
          setFieldErrors(err.details.fieldErrors);
          fail("Please check the highlighted fields.");
        } else if (err.code === "rate_limited") {
          fail("Too many attempts — please try again in an hour.");
        } else if (res.status === 404) {
          fail("Sign-up isn't open yet. Please check back soon.");
        } else {
          fail(err.message || "Something went wrong. Try again in a minute.");
        }
      }
    } catch {
      fail(NETWORK_ERROR);
    } finally {
      setPending(false);
    }
  }

  const fe = (k) => (fieldErrors[k] && fieldErrors[k][0]) || "";
  const errCls = (k) => (fe(k) ? "!border-danger" : "");

  let status = null;
  if (check.state === "checking") status = <span className="text-ink-muted">Checking…</span>;
  else if (check.state === "free") status = <span className="font-semibold text-success">✓ {check.slug}.looqstore.com is free</span>;
  else if (check.state === "taken") status = (
    <span className="text-danger">Taken{check.suggestion ? <> — try <button type="button" onClick={() => pickSuggestion(check.suggestion)} className="font-semibold underline underline-offset-2 hover:text-ink">{check.suggestion}</button></> : "."}</span>
  );
  else if (check.state === "error") status = <span className="text-ink-muted">Couldn't check this address right now. You can still submit.</span>;
  else if (subdomain && slug.length < 3) status = <span className="text-ink-muted">Use at least 3 letters or numbers.</span>;

  return (
    <>
{result ? <Done result={result} email={email.trim()} H={H} /> : (
            <>
              <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent">Get started</p>
              <H ref={headRef} tabIndex={-1} id="overlay-title" className="mt-1 text-[30px] font-extrabold leading-tight tracking-[-0.03em] outline-none sm:text-[34px]">Create your shop</H>
              <p className="mt-2 text-[15px] leading-6 text-ink-muted">Pick a name and an address. Then pay ₹199/month + GST to open your shop. Cancel any time.</p>
              <div role="alert">{notice && <p className="mt-4 rounded-tile border border-danger/30 bg-danger/5 px-4 py-3 text-[14px] leading-5 text-danger">{notice}</p>}</div>
              <form onSubmit={submit} noValidate className="mt-6 space-y-4">
                <div>
                  <label htmlFor={`${pre}storeName`} className={label}>Store name<span className="text-accent" aria-hidden="true"> *</span></label>
                  <input id={`${pre}storeName`} className={`${field} ${errCls("storeName")}`} value={storeName} onChange={(e) => onStoreName(e.target.value)} placeholder="Mira Studio" autoComplete="organization" maxLength={80} required aria-invalid={!!fe("storeName")} />
                  {fe("storeName") && <p className="mt-1 text-[13px] text-danger">{fe("storeName")}</p>}
                </div>
                <div>
                  <label htmlFor={`${pre}subdomain`} className={label}>Shop address<span className="text-accent" aria-hidden="true"> *</span></label>
                  <div className={`flex h-12 items-center rounded-tile border bg-white transition-colors focus-within:border-ink ${check.state === "taken" ? "border-danger" : "border-border"}`}>
                    <input id={`${pre}subdomain`} value={subdomain} onChange={(e) => onSubdomain(e.target.value)} placeholder="mira-studio" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" aria-describedby={`${pre}subdomain-status`} className="h-full min-w-0 flex-1 rounded-l-tile bg-transparent pl-4 text-[16px] text-ink outline-none placeholder:text-ink-muted/60" />
                    <span className="shrink-0 select-none pr-4 text-[15px] text-ink-muted">.looqstore.com</span>
                  </div>
                  <p id={`${pre}subdomain-status`} aria-live="polite" className="mt-1.5 min-h-[20px] text-[13px] leading-5">{status}</p>
                </div>
                {method !== "email" ? (
                  <>
                    <div ref={errRef} tabIndex={-1} role="alert" aria-live="assertive" className="outline-none">
                  {error && <p className="rounded-tile border border-danger/30 bg-danger/5 px-4 py-3 text-[14px] leading-5 text-danger">{error}</p>}
                </div>
                                    <div className="space-y-3">
                      <GoogleButton onClick={googleSignup} className={googleReady ? "" : "opacity-60"} />
                      <GoogleButton onClick={() => { setError(""); setNotice(""); setMethod("email"); }} icon={<EnvelopeSimple size={19} aria-hidden="true" />}>Continue with email</GoogleButton>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="flex items-center justify-between text-[14px] text-ink-muted"><span>Signing up with email</span><button type="button" onClick={() => setMethod(null)} className="font-semibold text-ink underline underline-offset-2 hover:text-accent">Use Google instead</button></p>
                <div>
                  <label htmlFor={`${pre}name`} className={label}>Your name<span className="text-accent" aria-hidden="true"> *</span></label>
                  <input id={`${pre}name`} className={`${field} ${errCls("name")}`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Asha Rao" autoComplete="name" maxLength={100} required aria-invalid={!!fe("name")} />
                  {fe("name") && <p className="mt-1 text-[13px] text-danger">{fe("name")}</p>}
                </div>
                <div>
                  <label htmlFor={`${pre}email`} className={label}>Email<span className="text-accent" aria-hidden="true"> *</span></label>
                  <input id={`${pre}email`} type="email" className={`${field} ${errCls("email")}`} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required aria-invalid={!!fe("email")} />
                  {fe("email") && <p className="mt-1 text-[13px] text-danger">{fe("email")}</p>}
                </div>
                <div>
                  <label htmlFor={`${pre}password`} className={label}>Password<span className="text-accent" aria-hidden="true"> *</span></label>
                  <div className="relative">
                    <input id={`${pre}password`} type={show ? "text" : "password"} className={`${field} pr-12 ${errCls("password")}`} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`At least ${MIN_PASSWORD} characters`} autoComplete="new-password" minLength={MIN_PASSWORD} required aria-invalid={!!fe("password")} aria-describedby={`${pre}pw-hint`} />
                    <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-ink-muted hover:bg-tile hover:text-ink">{show ? <EyeSlash size={20} /> : <Eye size={20} />}</button>
                  </div>
                  <p id={`${pre}pw-hint`} className={`mt-1 text-[13px] ${fe("password") ? "text-danger" : "text-ink-muted"}`}>{fe("password") || `Use at least ${MIN_PASSWORD} characters.`}</p>
                </div>
                <div ref={errRef} tabIndex={-1} role="alert" aria-live="assertive" className="outline-none">
                  {error && <p className="rounded-tile border border-danger/30 bg-danger/5 px-4 py-3 text-[14px] leading-5 text-danger">{error}</p>}
                </div>
                                <button type="submit" disabled={pending || !canSubmit} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-ink px-6 text-[15px] font-semibold text-white transition hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
                  {pending ? <><SpinnerGap size={18} className="animate-spin" aria-hidden="true" /> Creating your shop…</> : <>Create my shop <ArrowRight size={18} weight="bold" aria-hidden="true" /></>}
                </button>
                  </>
                )}
                <p className="text-center text-[13px] leading-5 text-ink-muted">By creating a shop you agree to the <a href="/terms" className="font-semibold text-ink underline underline-offset-2">Terms</a> and <a href="/privacy" className="font-semibold text-ink underline underline-offset-2">Privacy policy</a>.</p>
                {modal && <p className="text-center text-[14px] text-ink-muted">Already have a shop? <button type="button" onClick={(e) => openLogin(e.currentTarget)} className="font-semibold text-ink underline underline-offset-2 hover:text-accent">Log in</button></p>}
              </form>
            </>
          )}
    </>
  );
}

export default function Signup() {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <div className="min-h-screen bg-bg font-inter text-ink">
      <Header />
      <main className="mx-auto max-w-[520px] px-4 py-8 sm:px-5 sm:py-14">
        <div className="rounded-[24px] border border-border bg-white p-5 shadow-float sm:p-8">
          <SignupForm />
        </div>
      </main>
    </div>
  );
}
