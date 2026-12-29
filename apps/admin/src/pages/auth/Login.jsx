import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeSlash, EnvelopeSimple, Key, LockKey, User } from "@phosphor-icons/react";
import { Button, IconButton, Input, toast } from "@looq-store/shared/ui";
import { API_BASE, api } from "../../lib/api";
import { useAdmin } from "../../lib/context";
import { fmtClock, useCountdown } from "../../lib/util";
import { Brand } from "../../components/Shell";
import { Notice } from "../../components/common";
import { Frame } from "../../components/auth/AuthFrame";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.8-2.1 5.2-4.5 6.8l7.3 5.7c4.3-4 6.9-9.9 6.9-17z" />
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.9 2.3-8.6 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

function PasswordInput({ label, value, onChange, error, autoComplete, hint, ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <Input
      label={label}
      type={show ? "text" : "password"}
      autoComplete={autoComplete}
      value={value}
      onChange={onChange}
      error={error}
      hint={hint}
      prefix={<LockKey size={18} aria-hidden="true" />}
      suffix={<IconButton icon={show ? EyeSlash : Eye} label={show ? "Hide password" : "Show password"} size="sm" onClick={() => setShow((s) => !s)} />}
      {...rest}
    />
  );
}

export default function Login() {
  const { login, setupStore, notice, tenant } = useAdmin();
  const [mode, setMode] = useState("signin"); // signin | setup
  const [providers, setProviders] = useState(null);
  useEffect(() => { api.authProviders().then(setProviders).catch(() => setProviders(null)); }, []);
  const minLen = providers?.passwordRules?.minLength || 8;
  const google = !!providers?.google?.enabled;
  const storeName = tenant?.name;

  return (
    <Frame wide={mode === "setup"}>
      <Brand />
      {mode === "signin"
        ? <SignIn login={login} notice={notice} google={google} onSetup={() => setMode("setup")} storeName={storeName} />
        : <Setup setupStore={setupStore} minLen={minLen} onBack={() => setMode("signin")} />}
    </Frame>
  );
}

function SignIn({ login, notice, google, onSetup, storeName }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null); // { text, tone, resend? }
  const [until, setUntil] = useState(0);
  const left = useCountdown(until);
  const locked = left > 0;

  const submit = async (e) => {
    e.preventDefault();
    if (locked) return;
    // the platform owner signs in here too, with the username "system_admin", and only sees the owner dashboard
    if (email.trim().toLowerCase() === "system_admin") {
      if (!password) { setErrors({ password: "Enter your password." }); return; }
      setBusy(true); setFormError(null);
      try { const { systemLogin } = await import("../System"); await systemLogin("system_admin", password); window.location.assign("/system"); }
      catch (err) { if (err.status === 429) setUntil(Date.now() + (err.retryAfter || 900) * 1000); else setFormError({ text: err.status === 401 ? "That username and password don't match." : "Couldn't sign you in. Please try again." }); }
      finally { setBusy(false); }
      return;
    }
    const er = {};
    if (!EMAIL_RE.test(email.trim())) er.email = "Enter a valid email address.";
    if (!password) er.password = "Enter your password.";
    setErrors(er);
    setFormError(null);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await login(email, password);
    } catch (err) {
      if (err.code === "no_admin_access") setFormError({ text: "This account has no admin access." });
      else if (err.status === 401) setFormError({ text: "That email and password don't match." });
      else if (err.status === 403 && err.code === "email_not_verified") setFormError({ text: "Verify your email first — we sent you a link.", resend: true });
      else if (err.status === 429) { setUntil(Date.now() + (err.retryAfter || 60) * 1000); setFormError(null); }
      else if (err.status === 0) setFormError({ text: `${err.message}${API_BASE ? "" : " (API: this site's /api)"}` });
      else setFormError({ text: "Couldn't sign you in. Please try again." });
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    try { await api.resendVerification(email.trim()); toast.success("If that account needs verifying, a new link is on its way."); }
    catch { toast.error("Couldn't send the email right now."); }
  };

  return (
    <>
      <h1 className="mt-8 text-display">Welcome back</h1>
      <p className="mt-2 text-body text-ink-muted">Sign in to manage {storeName || "your store"}.</p>
      {notice && <Notice tone="info" className="mt-5">{notice}</Notice>}
      {locked && <Notice tone="warning" className="mt-5" title="Too many attempts">Try again in <strong className="tabular-nums">{fmtClock(left)}</strong>. This protects your account from guessing.</Notice>}
      {formError && (
        <Notice tone="error" className="mt-5" action={formError.resend ? <Button size="sm" variant="secondary" onClick={resend}>Resend</Button> : null}>{formError.text}</Notice>
      )}
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
        <Input label="Email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus data-autofocus
          value={email} onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: "" })); }} error={errors.email} prefix={<EnvelopeSimple size={18} aria-hidden="true" />} />
        <PasswordInput label="Password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setErrors((x) => ({ ...x, password: "" })); }} error={errors.password} />
        <div className="-mt-1 flex justify-end"><Link to="/forgot" className="text-label text-ink underline-offset-4 hover:underline">Forgot password?</Link></div>
        <Button type="submit" size="lg" fullWidth loading={busy} disabled={locked} disabledReason={locked ? `Try again in ${fmtClock(left)}` : undefined}>Sign in</Button>
      </form>
      {google && (
        <>
          <div className="my-5 flex items-center gap-3 text-caption text-ink-muted"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
          <a href={api.googleStartUrl()} className="flex h-12 w-full items-center justify-center gap-2.5 rounded-[12px] border border-border bg-surface text-label font-semibold text-ink transition-colors hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
            <GoogleG /> Continue with Google
          </a>
        </>
      )}
      <p className="mt-6 text-center text-body text-ink-muted">
        First time here?{" "}
        <button type="button" onClick={onSetup} className="font-semibold text-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">Set up this store</button>
      </p>
      <p className="mt-3 text-center text-caption text-ink-muted">Your sign-in is kept in this browser tab only and forgotten when you close it.</p>
    </>
  );
}

function Setup({ setupStore, minLen, onBack }) {
  const [f, setF] = useState({ key: "", name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [until, setUntil] = useState(0);
  const left = useCountdown(until);
  const set = (patch) => { setF((s) => ({ ...s, ...patch })); setErrors({}); setFormError(""); };

  const submit = async (e) => {
    e.preventDefault();
    if (left > 0) return;
    const er = {};
    if (!f.key.trim()) er.key = "Paste the setup key from your platform setup.";
    if (!f.name.trim()) er.name = "Enter your name.";
    if (!EMAIL_RE.test(f.email.trim())) er.email = "Enter a valid email address.";
    if (f.password.length < minLen) er.password = `Use at least ${minLen} characters.`;
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    setFormError("");
    try {
      await setupStore(f.key.trim(), f);
      set({ key: "", password: "" });
    } catch (err) {
      setF((s) => ({ ...s, key: "" })); // never keep the setup key around after an attempt
      if (err.code === "no_admin_access") setFormError("The account was created but has no admin access. Contact support.");
      else if (err.status === 401 || err.status === 403) setFormError("That setup key isn't right. Paste the ADMIN_KEY exactly as it was given to you.");
      else if (err.status === 409) setFormError("This store already has an admin. Go back and sign in instead.");
      else if (err.status === 422 || err.status === 400) setFormError(err.message || "Check the details and try again.");
      else if (err.status === 429) setUntil(Date.now() + (err.retryAfter || 60) * 1000);
      else if (err.status === 0) setFormError(err.message);
      else setFormError("Couldn't set up the store. Please try again.");
    } finally { setBusy(false); }
  };

  return (
    <>
      <h1 className="mt-8 text-display">Set up this store</h1>
      <p className="mt-2 text-body text-ink-muted">Create the first admin account. You only need the one-time setup key once — it is sent to the server for this step and never stored.</p>
      {left > 0 && <Notice tone="warning" className="mt-5" title="Too many attempts">Try again in <strong className="tabular-nums">{fmtClock(left)}</strong>.</Notice>}
      {formError && <Notice tone="error" className="mt-5">{formError}</Notice>}
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate autoComplete="off">
        <PasswordInput label="Setup key (ADMIN_KEY)" autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus data-autofocus
          value={f.key} onChange={(e) => set({ key: e.target.value })} error={errors.key} hint="Shown once when your platform was created, or in the server's environment as ADMIN_KEY." prefix={<Key size={18} aria-hidden="true" />} />
        <Input label="Your name" autoComplete="name" value={f.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} prefix={<User size={18} aria-hidden="true" />} />
        <Input label="Email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={f.email} onChange={(e) => set({ email: e.target.value })} error={errors.email} prefix={<EnvelopeSimple size={18} aria-hidden="true" />} />
        <PasswordInput label="Password" autoComplete="new-password" value={f.password} onChange={(e) => set({ password: e.target.value })} error={errors.password} hint={`At least ${minLen} characters.`} />
        <Button type="submit" size="lg" fullWidth loading={busy} disabled={left > 0}>Create admin &amp; sign in</Button>
      </form>
      <p className="mt-6 text-center text-body text-ink-muted">
        Already set up?{" "}
        <button type="button" onClick={onBack} className="font-semibold text-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">Back to sign in</button>
      </p>
    </>
  );
}
