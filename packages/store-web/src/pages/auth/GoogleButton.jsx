import { useState } from "react";
import { GoogleLogo } from "@phosphor-icons/react";
import { Button, toast } from "@looq-store/shared/ui";
import { authBackend } from "../../lib/backend";
import { useAuth } from "../../auth/AuthProvider";

/** "Continue with Google" — rendered only when the server reports google.enabled. */
export default function GoogleButton({ next = "/" }) {
  const { providers } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!providers?.google?.enabled) return null;
  const go = async () => {
    setBusy(true);
    try {
      const url = await authBackend.googleStart(next);
      window.location.assign(url);
    } catch (e) {
      setBusy(false);
      toast.error(e?.message || "Google sign-in isn't available right now.");
    }
  };
  return (
    <>
      <Button variant="secondary" size="lg" fullWidth icon={GoogleLogo} loading={busy} onClick={go}>Continue with Google</Button>
      <div className="my-4 flex items-center gap-3 text-caption text-ink-muted" aria-hidden="true"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
    </>
  );
}
