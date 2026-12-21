import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { Button, Input, Spinner } from "@looq-store/shared/ui";
import { isEmail } from "../../lib/format";
import { authBackend } from "../../lib/backend";
import useCountdown from "../../hooks/useCountdown";
import usePageTitle from "../../hooks/usePageTitle";
import AuthShell, { FormError, FormNotice } from "./AuthShell";

/** The token is single-use: share one request per token so React StrictMode's double effect doesn't burn it. */
const inflight = new Map();
const verifyOnce = (token) => {
  if (!inflight.has(token)) inflight.set(token, authBackend.verify(token));
  return inflight.get(token);
};

export default function Verify() {
  usePageTitle("Verify email");
  const [sp] = useSearchParams();
  const token = sp.get("token") || "";
  const [state, setState] = useState(token ? "verifying" : "missing"); // verifying | ok | failed | missing
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);
  const cool = useCountdown();

  useEffect(() => {
    if (!token) return undefined;
    let live = true;
    setState("verifying");
    verifyOnce(token).then(() => live && setState("ok")).catch((e) => live && (e.isNetwork ? (setErr(e.message), setState("failed")) : setState("failed")));
    return () => { live = false; };
  }, [token]);

  const resend = async (e) => {
    e.preventDefault();
    if (!isEmail(email) || cool.left > 0) { if (!isEmail(email)) setErr("Enter a valid email address"); return; }
    setErr("");
    cool.start(30);
    try { await authBackend.resend(email.trim()); setSent(true); } catch (x) { setErr(x.message); }
  };

  if (state === "verifying") {
    return <AuthShell title="Verifying your email"><div className="grid place-items-center py-6" role="status" aria-label="Verifying"><Spinner size={28} /></div></AuthShell>;
  }
  if (state === "ok") {
    return (
      <AuthShell title="Email verified">
        <div className="space-y-4 text-center">
          <CheckCircle size={48} weight="fill" className="mx-auto text-success" aria-hidden="true" />
          <p className="text-body text-ink">Thanks! Your email address is confirmed and your account is ready.</p>
          <Link to="/login"><Button size="lg" fullWidth>Log in</Button></Link>
        </div>
      </AuthShell>
    );
  }
  return (
    <AuthShell title={state === "missing" ? "Verify your email" : "This link didn't work"}>
      <div className="space-y-4">
        <p className="flex items-start gap-2 text-body text-ink"><WarningCircle size={22} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
          {state === "missing" ? "Open the verification link from your email to continue." : "The verification link is invalid or has expired. Verification links work once and last 24 hours."}</p>
        <form onSubmit={resend} noValidate className="space-y-3">
          <Input label="Send me a new link" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <FormError>{err}</FormError>
          {sent && <FormNotice tone="success">If that address has an unverified account, a new link is on its way.</FormNotice>}
          <Button type="submit" size="lg" fullWidth variant="secondary" disabled={cool.left > 0} needsNetwork>{cool.left > 0 ? `Resend in ${cool.left}s` : "Send new link"}</Button>
        </form>
      </div>
    </AuthShell>
  );
}
