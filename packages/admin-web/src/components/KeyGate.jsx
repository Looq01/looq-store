import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Eye, EyeSlash, LockKey } from "@phosphor-icons/react";
import { Button, IconButton, Input } from "@looq-store/shared/ui";
import { API_BASE } from "../lib/api";
import { useAdmin } from "../lib/context";
import { Brand } from "./Shell";
import { Notice } from "./common";

function Frame({ children }) {
  const reduced = useReducedMotion();
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-tile/60 px-4 py-10">
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent-soft blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-24 h-72 w-72 rounded-full bg-ink/5 blur-3xl" />
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-md rounded-sheet border border-border bg-surface p-7 shadow-float sm:p-9"
      >
        {children}
      </motion.div>
    </div>
  );
}

export function BootScreen() {
  return (
    <Frame>
      <Brand />
      <div className="mt-8 flex flex-col gap-3" role="status" aria-label="Loading">
        <div className="h-4 w-2/3 animate-pulse rounded-pill bg-tile" />
        <div className="h-12 animate-pulse rounded-tile bg-tile" />
        <div className="h-12 animate-pulse rounded-tile bg-tile" />
      </div>
    </Frame>
  );
}

export function BootError() {
  const { bootError, bootstrap, signOut } = useAdmin();
  return (
    <Frame>
      <Brand />
      <h1 className="mt-8 text-display">Can't reach the store</h1>
      <p className="mt-2 text-body text-ink-muted">{bootError?.message || "The API did not answer."}</p>
      <div className="mt-6 flex gap-2">
        <Button onClick={bootstrap}>Retry</Button>
        <Button variant="ghost" onClick={signOut}>Use another key</Button>
      </div>
    </Frame>
  );
}

export default function KeyGate() {
  const { connect, notice } = useAdmin();
  const [value, setValue] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    const k = value.trim();
    if (!k) { setError("Enter your admin key."); return; }
    setBusy(true);
    setError("");
    try {
      await connect(k);
    } catch (err) {
      if (err.status === 401) setError("That key doesn't match. Use the ADMIN_KEY from your server's .env file.");
      else if (err.status === 429) setError("Too many attempts — wait a minute, then try again.");
      else if (err.status === 0) setError(`${err.message} (API: ${API_BASE || "this site's /api"})`);
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Frame>
      <Brand />
      <h1 className="mt-8 text-display">Welcome back</h1>
      <p className="mt-2 text-body text-ink-muted">Enter your admin key to manage your store.</p>
      {notice && <Notice tone="info" className="mt-5">{notice}</Notice>}
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
        <Input
          label="Admin key"
          type={show ? "text" : "password"}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          data-autofocus
          value={value}
          onChange={(e) => { setValue(e.target.value); setError(""); }}
          error={error}
          prefix={<LockKey size={18} aria-hidden="true" />}
          suffix={<IconButton icon={show ? EyeSlash : Eye} label={show ? "Hide key" : "Show key"} size="sm" onClick={() => setShow((s) => !s)} />}
          placeholder="••••••••••••"
        />
        <Button type="submit" size="lg" fullWidth loading={busy}>Unlock admin</Button>
      </form>
      <p className="mt-5 text-caption text-ink-muted">The key is kept in this browser tab only and is forgotten when you close it.</p>
    </Frame>
  );
}
