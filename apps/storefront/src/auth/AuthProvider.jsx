import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { authBackend } from "../lib/backend";
import { useStore } from "../store/StoreProvider";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

/**
 * Accounts for whichever backend the tenant uses (looq cookie+CSRF / bearer, or Medusa emailpass). Boots with /api/auth/me.
 * `enabled` is false when the auth endpoints aren't reachable, so the UI can hide login entry points instead of showing errors.
 */
export default function AuthProvider({ children }) {
  const { refreshCart, ready } = useStore();
  const [state, setState] = useState({ loading: true, user: null, providers: null });
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []); // StrictMode re-mounts: reset on mount

  const boot = useCallback(async () => {
    const [p, me] = await Promise.allSettled([authBackend.providers(), authBackend.me()]);
    if (!alive.current) return;
    setState({
      loading: false,
      providers: p.status === "fulfilled" ? p.value : null,
      user: me.status === "fulfilled" ? me.value.user : null,
    });
  }, []);
  useEffect(() => { if (ready) boot(); }, [ready, boot]);

  const afterIdentityChange = useCallback(() => {
    // the cart follows the shopper (guest cart is attached to the account on login)
    Promise.resolve(authBackend.syncCartIdentity?.()).catch(() => {}).finally(() => refreshCart());
  }, [refreshCart]);

  const login = useCallback(async (email, password) => {
    const { user } = await authBackend.login({ email: email.trim(), password });
    setState((s) => ({ ...s, user }));
    afterIdentityChange();
    return user;
  }, [afterIdentityChange]);

  const logout = useCallback(async ({ everywhere = false } = {}) => {
    try { await (everywhere ? authBackend.logoutAll() : authBackend.logout()); } catch { /* the local state is cleared regardless */ }
    setState((s) => ({ ...s, user: null }));
    refreshCart();
  }, [refreshCart]);

  const updateProfile = useCallback(async (patch) => {
    const { user } = await authBackend.update(patch);
    setState((s) => ({ ...s, user: user || s.user }));
    return user;
  }, []);

  const value = useMemo(() => ({
    loading: state.loading,
    user: state.user,
    providers: state.providers,
    enabled: !!state.providers,
    loggedIn: !!state.user,
    login, logout, updateProfile, refresh: boot,
    register: (b) => authBackend.register(b),
  }), [state, login, logout, updateProfile, boot]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
