import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Eye, EyeSlash, LockKey } from "@phosphor-icons/react";
import { Button, IconButton, Input } from "@looq-store/shared/ui";
import { api } from "../../lib/api";
import { Brand } from "../../components/Shell";
import { Notice } from "../../components/common";
import { Frame } from "../../components/auth/AuthFrame";

export default function Reset() {
  const [params] = useSearchParams();
  const [token] = useState(() => params.get("token") || ""); // read once, then removed from the address bar / history
  useEffect(() => { if (token) window.history.replaceState(window.history.state, "", window.location.pathname); }, [token]);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (pw.length < 8) er.pw = "Use at least 8 characters.";
    if (pw2 !== pw) er.pw2 = "The passwords don't match.";
    setErrors(er); setFormError("");
    if (Object.keys(er).length) return;
    setBusy(true);
    try { await api.reset(token, pw); setDone(true); setPw(""); setPw2(""); }
    catch (err) {
      if (err.status === 400 || err.status === 401 || err.status === 410 || err.code === "invalid_token") setFormError("This reset link is invalid or has expired. Request a new one.");
      else if (err.status === 422) setFormError(err.message || "That password isn't allowed. Try a longer one.");
      else setFormError(err.status === 0 ? err.message : "Couldn't reset the password. Please try again.");
    } finally { setBusy(false); }
  };

  const eye = <IconButton icon={show ? EyeSlash : Eye} label={show ? "Hide passwords" : "Show passwords"} size="sm" onClick={() => setShow((s) => !s)} />;
  return (
    <Frame>
      <Brand />
      <h1 className="mt-8 text-display">Choose a new password</h1>
      {!token ? (
        <>
          <Notice tone="error" className="mt-5">This page needs the link from your reset email.</Notice>
          <Link to="/forgot" className="mt-6 inline-block text-label font-semibold text-ink underline-offset-4 hover:underline">Request a new link</Link>
        </>
      ) : done ? (
        <>
          <Notice tone="success" className="mt-5" title="Password updated">You can sign in with your new password now.</Notice>
          <Link to="/" className="mt-6 inline-block"><Button size="lg">Go to sign in</Button></Link>
        </>
      ) : (
        <>
          {formError && <Notice tone="error" className="mt-5" action={<Link to="/forgot" className="text-label font-semibold underline">New link</Link>}>{formError}</Notice>}
          <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
            <Input label="New password" type={show ? "text" : "password"} autoComplete="new-password" autoFocus data-autofocus value={pw} onChange={(e) => { setPw(e.target.value); setErrors({}); }} error={errors.pw} prefix={<LockKey size={18} aria-hidden="true" />} suffix={eye} />
            <Input label="Repeat password" type={show ? "text" : "password"} autoComplete="new-password" value={pw2} onChange={(e) => { setPw2(e.target.value); setErrors({}); }} error={errors.pw2} prefix={<LockKey size={18} aria-hidden="true" />} />
            <Button type="submit" size="lg" fullWidth loading={busy}>Update password</Button>
          </form>
        </>
      )}
    </Frame>
  );
}
