import { useState } from "react";
import { Link } from "react-router-dom";
import { EnvelopeSimple } from "@phosphor-icons/react";
import { Button, Input } from "@looq-store/shared/ui";
import { api } from "../../lib/api";
import { fmtClock, useCountdown } from "../../lib/util";
import { Brand } from "../../components/Shell";
import { Notice } from "../../components/common";
import { Frame } from "../../components/auth/AuthFrame";

export default function Forgot() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [until, setUntil] = useState(0);
  const left = useCountdown(until);

  const submit = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError("Enter a valid email address."); return; }
    setBusy(true); setError("");
    try { await api.forgot(email.trim()); setSent(true); }
    catch (err) {
      if (err.status === 429) setUntil(Date.now() + (err.retryAfter || 60) * 1000);
      else setError(err.status === 0 ? err.message : "Couldn't send the email right now. Please try again.");
    } finally { setBusy(false); }
  };

  return (
    <Frame>
      <Brand />
      <h1 className="mt-8 text-display">Reset your password</h1>
      {sent ? (
        <>
          <Notice tone="success" className="mt-5" title="Check your inbox">If an account exists for that email, a reset link is on its way. It works once and expires in an hour.</Notice>
          <Link to="/" className="mt-6 inline-block text-label font-semibold text-ink underline-offset-4 hover:underline">Back to sign in</Link>
        </>
      ) : (
        <>
          <p className="mt-2 text-body text-ink-muted">Enter your email and we'll send you a link to choose a new password.</p>
          {left > 0 && <Notice tone="warning" className="mt-5">Too many requests. Try again in <strong className="tabular-nums">{fmtClock(left)}</strong>.</Notice>}
          <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
            <Input label="Email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} autoFocus data-autofocus value={email}
              onChange={(e) => { setEmail(e.target.value); setError(""); }} error={error} prefix={<EnvelopeSimple size={18} aria-hidden="true" />} />
            <Button type="submit" size="lg" fullWidth loading={busy} disabled={left > 0}>Send reset link</Button>
          </form>
          <Link to="/" className="mt-6 inline-block text-label text-ink-muted underline-offset-4 hover:text-ink hover:underline">Back to sign in</Link>
        </>
      )}
    </Frame>
  );
}
