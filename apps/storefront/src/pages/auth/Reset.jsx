import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle } from "@phosphor-icons/react";
import { Button } from "@looq-store/shared/ui";
import { authBackend } from "../../lib/backend";
import { useAuth } from "../../auth/AuthProvider";
import PasswordField from "../../auth/PasswordField";
import usePageTitle from "../../hooks/usePageTitle";
import AuthShell, { FormError } from "./AuthShell";

export default function Reset() {
  usePageTitle("Reset password");
  const [sp] = useSearchParams();
  // read once, then take the one-time token out of the address bar / history (third-party scripts and screen shares can see the URL)
  const [token] = useState(() => sp.get("token") || "");
  const [email] = useState(() => sp.get("email") || ""); // Medusa reset links carry the email too
  useEffect(() => { if (token || email) window.history.replaceState(window.history.state, "", window.location.pathname); }, [token, email]);
  const navigate = useNavigate();
  const { providers } = useAuth();
  const minLength = providers?.passwordRules?.minLength || 8;
  const [pw, setPw] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [dead, setDead] = useState(!token);
  const err = touched && pw.length < minLength ? `Use at least ${minLength} characters` : "";

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (pw.length < minLength || busy) return;
    setBusy(true);
    setError("");
    try {
      await authBackend.reset({ token, password: pw, email });
      setDone(true);
    } catch (x) {
      if (x.isNetwork || x.status === 429) setError(x.message);
      else if (x.status === 422) setError(x.message || "Choose a stronger password.");
      else setDead(true);
    } finally { setBusy(false); }
  };

  if (done) {
    return (
      <AuthShell title="Password updated">
        <div className="space-y-4 text-center">
          <CheckCircle size={48} weight="fill" className="mx-auto text-success" aria-hidden="true" />
          <p className="text-body text-ink">Your password has been changed. You can log in with it now.</p>
          <Button size="lg" fullWidth onClick={() => navigate("/login", { replace: true })}>Log in</Button>
        </div>
      </AuthShell>
    );
  }
  if (dead) {
    return (
      <AuthShell title="This link has expired">
        <div className="space-y-4">
          <p className="text-body text-ink">The reset link is invalid, already used, or older than 1 hour.</p>
          <Link to="/forgot"><Button size="lg" fullWidth>Get a new link</Button></Link>
        </div>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={submit} noValidate className="space-y-4">
        <PasswordField label="New password" autoComplete="new-password" meter minLength={minLength} value={pw} onChange={(e) => setPw(e.target.value)} onBlur={() => setTouched(true)} error={err} />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" fullWidth loading={busy} needsNetwork>Update password</Button>
      </form>
    </AuthShell>
  );
}
