import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { EnvelopeSimple } from "@phosphor-icons/react";
import { Button, Input } from "@looq-store/shared/ui";
import { isEmail } from "../../lib/format";
import { safeNext } from "../../lib/backend/session";
import { authBackend } from "../../lib/backend";
import { useAuth } from "../../auth/AuthProvider";
import PasswordField from "../../auth/PasswordField";
import useCountdown from "../../hooks/useCountdown";
import usePageTitle from "../../hooks/usePageTitle";
import AuthShell, { ACCOUNT_PERKS, FormError, FormNotice } from "./AuthShell";
import GoogleButton from "./GoogleButton";

export default function Signup() {
  usePageTitle("Create account");
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(sp.get("next"), "/account");
  const { user, loading, enabled, providers, register, login } = useAuth();
  const minLength = providers?.passwordRules?.minLength || 8;
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [touched, setTouched] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [resent, setResent] = useState(false);
  const cool = useCountdown();

  if (!loading && user) return <Navigate to={next} replace />;

  const errs = {
    name: f.name.trim().length < 2 ? "Enter your name" : "",
    email: !isEmail(f.email) ? "Enter a valid email address" : "",
    password: f.password.length < minLength ? `Use at least ${minLength} characters` : "",
  };
  const show = (k) => (touched[k] ? errs[k] : "");
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }));

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true });
    if (errs.name || errs.email || errs.password || busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await register({ name: f.name.trim(), email: f.email.trim(), password: f.password });
      if (r?.verificationRequired) { setSent(true); return; }
      try { await login(f.email, f.password); navigate(next, { replace: true }); }
      catch { navigate(`/login?email=${encodeURIComponent(f.email.trim())}`, { replace: true }); }
    } catch (err) {
      setError(err.status === 429 ? "Too many attempts. Please wait a minute and try again." : err.isNetwork ? err.message : err.status === 422 ? err.message : "We couldn't create your account. Please check your details and try again.");
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (cool.left > 0) return;
    cool.start(30);
    try { await authBackend.resend(f.email.trim()); setResent(true); } catch (err) { setError(err.message); }
  };

  if (sent) {
    return (
      <AuthShell title="Check your inbox">
        <div className="space-y-4 text-body text-ink">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-tile"><EnvelopeSimple size={24} aria-hidden="true" /></span>
          <p>We sent a verification link to <b className="break-all">{f.email.trim()}</b>. Open it to activate your account, then log in.</p>
          <p className="text-ink-muted">Didn't get it? Check your spam folder or resend the email.</p>
          <FormError>{error}</FormError>
          {resent && cool.left > 0 && <FormNotice tone="success">Sent again. You can resend in {cool.left}s.</FormNotice>}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="lg" onClick={resend} disabled={cool.left > 0}>Resend email</Button>
            <Button size="lg" onClick={() => navigate("/login")}>Go to log in</Button>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      perks={ACCOUNT_PERKS}
      title="Create your account"
      subtitle="Save your details for faster checkout and keep track of your orders."
      footer={<>Already have an account? <Link to={`/login${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-ink underline underline-offset-2">Log in</Link></>}
    >
      {!enabled && !loading ? (
        <FormNotice>Accounts aren't available right now. You can still shop and check out as a guest.</FormNotice>
      ) : providers && providers.allowSignups === false ? (
        <FormNotice>New sign-ups are closed for this store. If you already have an account, <Link to="/login" className="underline">log in</Link>.</FormNotice>
      ) : (
        <>
          <GoogleButton next={next} />
          <form onSubmit={submit} noValidate className="space-y-4">
            <Input label="Full name" autoComplete="name" value={f.name} onChange={set("name")} onBlur={blur("name")} error={show("name")} />
            <Input label="Email" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={set("email")} onBlur={blur("email")} error={show("email")} />
            <PasswordField label="Password" autoComplete="new-password" meter minLength={minLength} value={f.password} onChange={set("password")} onBlur={blur("password")} error={show("password")} />
            <FormError>{error}</FormError>
            <Button type="submit" size="lg" fullWidth loading={busy} needsNetwork>Create account</Button>
            <p className="text-center text-caption text-ink-muted">By creating an account you agree to our <Link to="/p/terms" className="underline">Terms</Link> and <Link to="/p/privacy" className="underline">Privacy policy</Link>.</p>
          </form>
        </>
      )}
    </AuthShell>
  );
}
