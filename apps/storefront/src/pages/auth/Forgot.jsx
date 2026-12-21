import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button, Input } from "@looq-store/shared/ui";
import { isEmail } from "../../lib/format";
import { authBackend } from "../../lib/backend";
import useCountdown from "../../hooks/useCountdown";
import usePageTitle from "../../hooks/usePageTitle";
import AuthShell, { FormError, FormNotice } from "./AuthShell";

export default function Forgot() {
  usePageTitle("Forgot password");
  const [sp] = useSearchParams();
  const [email, setEmail] = useState(sp.get("email") || "");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const cool = useCountdown();
  const err = touched && !isEmail(email) ? "Enter a valid email address" : "";

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!isEmail(email) || busy || cool.left > 0) return;
    setBusy(true);
    setError("");
    try {
      await authBackend.forgot(email.trim());
      setSent(true);
      cool.start(30);
    } catch (x) {
      setError(x.status === 429 ? "Too many requests. Please wait a minute and try again." : x.isNetwork ? x.message : "We couldn't send the email right now. Please try again.");
    } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Forgot your password?" subtitle="Enter your email and we'll send you a link to choose a new one." footer={<Link to="/login" className="font-semibold text-ink underline underline-offset-2">Back to log in</Link>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched(true)} error={err} />
        <FormError>{error}</FormError>
        {sent && <FormNotice tone="success">If an account exists for that email, a reset link is on its way. It works once and expires in 1 hour.</FormNotice>}
        <Button type="submit" size="lg" fullWidth loading={busy} disabled={cool.left > 0} needsNetwork>{cool.left > 0 ? `Send again in ${cool.left}s` : sent ? "Send again" : "Send reset link"}</Button>
      </form>
    </AuthShell>
  );
}
