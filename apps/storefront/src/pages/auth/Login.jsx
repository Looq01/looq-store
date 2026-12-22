import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Button, Input } from "@looq-store/shared/ui";
import { isEmail } from "../../lib/format";
import { safeNext } from "../../lib/backend/session";
import { authBackend } from "../../lib/backend";
import { useAuth } from "../../auth/AuthProvider";
import PasswordField from "../../auth/PasswordField";
import useCountdown, { mmss } from "../../hooks/useCountdown";
import usePageTitle from "../../hooks/usePageTitle";
import AuthShell, { ACCOUNT_PERKS, FormError, FormNotice } from "./AuthShell";
import GoogleButton from "./GoogleButton";

export default function Login() {
  usePageTitle("Log in");
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(sp.get("next"), "/account");
  const { user, loading, enabled, login } = useAuth();
  const [email, setEmail] = useState(sp.get("email") || "");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [unverified, setUnverified] = useState(false);
  const [resent, setResent] = useState(false);
  const lock = useCountdown();
  const cool = useCountdown();

  // Only jump into the field with a mouse and keyboard; on phones a focused field just looks pressed.
  useEffect(() => { if (window.matchMedia?.("(pointer: fine)").matches) document.getElementById("login-email")?.focus(); }, []);

  if (!loading && user) return <Navigate to={next} replace />;

  const emailErr = touched.email && !isEmail(email) ? "Enter a valid email address" : "";
  const pwErr = touched.password && !password ? "Enter your password" : "";
  const locked = lock.left > 0;

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ email: true, password: true });
    if (!isEmail(email) || !password || busy || locked) return;
    setBusy(true);
    setError("");
    setUnverified(false);
    try {
      await login(email, password);
      navigate(next, { replace: true });
    } catch (err) {
      if (err.status === 429) { lock.start(err.retryAfter || 60); setError(""); }
      else if (err.status === 403 && err.code === "email_not_verified") setUnverified(true);
      else if (err.isNetwork) setError(err.message);
      else setError("Incorrect email or password.");
      setPassword("");
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (cool.left > 0) return;
    cool.start(30);
    try { await authBackend.resend(email.trim()); setResent(true); } catch (err) { setError(err.message); }
  };

  return (
    <AuthShell
      perks={ACCOUNT_PERKS}
      title="Log in"
      subtitle="Welcome back. Log in to see your orders and check out faster."
      footer={<>New here? <Link to={`/signup${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-ink underline underline-offset-2">Create an account</Link></>}
    >
      {!enabled && !loading ? (
        <FormNotice>Accounts aren't available right now. You can still shop and check out as a guest, and <Link to="/track" className="underline">track an order</Link> with its number.</FormNotice>
      ) : (
        <>
          <GoogleButton next={next} />
          <form onSubmit={submit} noValidate className="space-y-4">
            <Input id="login-email" label="Email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched((t) => ({ ...t, email: true }))} error={emailErr} />
            <PasswordField value={password} onChange={(e) => setPassword(e.target.value)} onBlur={() => setTouched((t) => ({ ...t, password: true }))} error={pwErr} />
            <div className="-mt-2 text-right"><Link to={`/forgot${email ? `?email=${encodeURIComponent(email)}` : ""}`} className="text-label font-semibold text-ink underline underline-offset-2 hover:text-accent">Forgot password?</Link></div>
            <FormError>{error}</FormError>
            {locked && <p role="alert" className="rounded-tile bg-danger/10 px-3 py-2.5 text-body text-danger">Too many attempts. For your security, try again in <b className="tabular-nums">{mmss(lock.left)}</b>.</p>}
            {unverified && (
              <div role="alert" className="space-y-2 rounded-tile bg-warning/10 px-3 py-3 text-body text-ink">
                <p>Please verify your email address before logging in. We sent you a link when you signed up.</p>
                {resent && cool.left > 0 ? <p className="text-caption text-ink-muted">Sent. Check your inbox (and spam). You can resend in {cool.left}s.</p> : (
                  <Button variant="secondary" size="sm" onClick={resend} disabled={cool.left > 0}>Resend verification email</Button>
                )}
              </div>
            )}
            <Button type="submit" size="lg" fullWidth loading={busy} disabled={locked} needsNetwork>{locked ? `Try again in ${mmss(lock.left)}` : "Log in"}</Button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
