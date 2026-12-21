import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Spinner } from "@looq-store/shared/ui";
import { authBackend } from "../../lib/backend";
import { safeNext } from "../../lib/backend/session";
import { useAuth } from "../../auth/AuthProvider";
import usePageTitle from "../../hooks/usePageTitle";
import AuthShell from "./AuthShell";

/** Medusa OAuth return (e.g. Google): exchanges ?code&state for a customer token, then continues to where the shopper was going. */
export default function AuthCallback() {
  usePageTitle("Signing you in");
  const { search } = useLocation();
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [failed, setFailed] = useState(false);
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    authBackend.googleCallback(search)
      .then(async () => {
        await refresh();
        let next = "/account";
        try { next = safeNext(window.sessionStorage.getItem("looq.oauth.next"), "/account"); window.sessionStorage.removeItem("looq.oauth.next"); } catch { /* ignore */ }
        navigate(next, { replace: true });
      })
      .catch(() => setFailed(true));
  }, [search, navigate, refresh]);
  return (
    <AuthShell title={failed ? "Sign-in didn't complete" : "Signing you in…"}>
      {failed ? <p className="text-body text-ink">Something went wrong with Google sign-in. <Link to="/login" className="font-semibold underline">Try again</Link>.</p>
        : <div className="grid place-items-center py-6" role="status" aria-label="Signing in"><Spinner size={28} /></div>}
    </AuthShell>
  );
}
