import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, api, session, setUnauthorizedHandler } from "./api";

const Ctx = createContext(null);
export const useAdmin = () => useContext(Ctx);

const ADMIN_ROLES = ["admin", "staff"];
const noAccess = () => new ApiError(403, "no_admin_access", "This account has no admin access.");

/**
 * Auth + shared admin state.
 * boot: "checking" | "anon" (show sign-in) | "ready" | "error" (API unreachable, retry)
 * The access token lives only in sessionStorage (see lib/api.js). The one-time setup key is never stored.
 */
export function AdminProvider({ children }) {
  const [boot, setBoot] = useState(() => (session.mode() !== "none" || /[?&]signin=google\b/.test(window.location.search) ? "checking" : "anon"));
  const [bootError, setBootError] = useState(null);
  const [user, setUser] = useState(null);
  const [tenant, setTenant] = useState(null); // GET /api/tenant/public (best effort)
  const [info, setInfo] = useState(null);
  const [storefront, setStorefront] = useState(null);
  const [notice, setNotice] = useState("");
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []); // StrictMode re-mounts: reset on mount

  const reset = useCallback((msg = "") => {
    session.clear();
    setUser(null);
    setInfo(null);
    setStorefront(null);
    setNotice(msg);
    setBoot("anon");
  }, []);

  useEffect(() => setUnauthorizedHandler(() => reset("Your session ended — please sign in again.")), [reset]);

  const loadTenant = useCallback(() => api.tenantPublic().then((t) => { if (alive.current) setTenant(t); return t; }).catch(() => null), []);
  useEffect(() => { loadTenant(); }, [loadTenant]);

  /** Finish signing in: role check, then load SourceInfo. Throws when the account can't use the admin. */
  const enter = useCallback(async (u) => {
    if (!u || !ADMIN_ROLES.includes(u.role)) throw noAccess();
    const ping = await api.ping();
    setUser(u);
    setInfo(ping?.source || null);
    setNotice("");
    setBoot("ready");
  }, []);

  const bootstrap = useCallback(async () => {
    setBoot("checking");
    setBootError(null);
    try {
      let mode = session.mode();
      if (mode === "none" && /[?&]signin=google\b/.test(window.location.search)) {
        // returned from "Continue with Google": the API set its session cookie
        const probe = await api.me({ cookies: true, auth: false });
        if (probe?.user) session.setCookieMode(probe.csrfToken);
        const url = new URL(window.location.href);
        url.searchParams.delete("signin");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
        mode = session.mode();
        if (mode === "none") { setNotice("Google sign-in didn't complete. Try again."); setBoot("anon"); return; }
        await enter(probe.user);
        return;
      }
      if (mode === "none") { setBoot("anon"); return; }
      const me = await api.me();
      if (me?.csrfToken && mode === "cookie") session.setCookieMode(me.csrfToken);
      if (!me?.user) { reset(""); return; }
      await enter(me.user);
    } catch (e) {
      if (e.code === "no_admin_access") {
        try { await api.logout(); } catch { /* ignore */ }
        reset("This account has no admin access.");
      } else if (e.status === 401) reset("Your session ended — please sign in again.");
      else if (e.status === 403) reset("This account has no admin access.");
      else { setBootError(e); setBoot("error"); }
    }
  }, [enter, reset]);

  useEffect(() => { if (boot === "checking") bootstrap(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  /** Email + password sign-in (bearer mode). Throws ApiError (401 / 403 / 429 / no_admin_access / network). */
  const login = useCallback(async (email, password) => {
    const res = await api.login(email.trim(), password);
    const token = res?.accessToken;
    if (!token) throw new ApiError(500, "no_token", "The server didn't return an access token. Check that it supports bearer sign-in.");
    session.setToken(token);
    try {
      await enter(res.user);
    } catch (e) {
      if (e.code === "no_admin_access") { try { await api.logout(); } catch { /* ignore */ } }
      session.clear();
      setUser(null);
      throw e;
    }
  }, [enter]);

  /** First run: create the first admin with the one-time setup key, then sign in. The key is not kept. */
  const setupStore = useCallback(async (setupKey, { name, email, password }) => {
    await api.bootstrapAdmin(setupKey, { name: name.trim(), email: email.trim(), password });
    await login(email, password);
  }, [login]);

  const signOut = useCallback(async () => {
    try { await api.logout(); } catch { /* token may already be dead */ }
    reset("");
  }, [reset]);

  const refreshInfo = useCallback(async () => {
    const res = await api.ping();
    setInfo(res?.source || null);
    loadTenant(); // source / mapping saves go through here: re-read tenant info so the "sample data" banner clears without a reload
    return res?.source;
  }, [loadTenant]);

  const loadStorefront = useCallback(async () => {
    const cfg = await api.storefront();
    setStorefront(cfg);
    return cfg;
  }, []);
  useEffect(() => { if (boot === "ready") loadStorefront().catch(() => {}); }, [boot, loadStorefront]);

  const value = useMemo(
    () => ({ boot, bootError, user, tenant, info, notice, storefront, setStorefront, loadStorefront, login, setupStore, signOut, bootstrap, refreshInfo, setInfo, loadTenant, isAdmin: user?.role === "admin" }),
    [boot, bootError, user, tenant, info, notice, storefront, loadStorefront, login, setupStore, signOut, bootstrap, refreshInfo, loadTenant]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
