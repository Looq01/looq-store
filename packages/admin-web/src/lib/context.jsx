import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, keyStore, setUnauthorizedHandler } from "./api";

const Ctx = createContext(null);
export const useAdmin = () => useContext(Ctx);

/**
 * Holds the admin key (sessionStorage), the SourceInfo from /ping and the storefront config.
 * boot: "locked" (show key prompt) | "checking" | "ready" | "error" (API unreachable, retry)
 */
export function AdminProvider({ children }) {
  const [key, setKey] = useState(() => keyStore.get());
  const [info, setInfo] = useState(null);
  const [boot, setBoot] = useState(() => (keyStore.get() ? "checking" : "locked"));
  const [bootError, setBootError] = useState(null);
  const [notice, setNotice] = useState("");
  const [storefront, setStorefront] = useState(null);

  const lock = useCallback((msg = "") => {
    keyStore.clear();
    setKey("");
    setInfo(null);
    setStorefront(null);
    setBoot("locked");
    setNotice(msg);
  }, []);

  useEffect(() => setUnauthorizedHandler(() => lock("Your session ended — enter the admin key again.")), [lock]);

  const connect = useCallback(async (candidate) => {
    const res = await api.ping(candidate); // throws ApiError (401 / 429 / network)
    keyStore.set(candidate);
    setKey(candidate);
    setInfo(res.source);
    setNotice("");
    setBoot("ready");
    return res.source;
  }, []);

  const bootstrap = useCallback(async () => {
    const k = keyStore.get();
    if (!k) { setBoot("locked"); return; }
    setBoot("checking");
    setBootError(null);
    try {
      await connect(k);
    } catch (e) {
      if (e.status === 401) lock("Your session ended — enter the admin key again.");
      else if (e.status === 429) { setBootError(e); setBoot("error"); }
      else { setBootError(e); setBoot("error"); }
    }
  }, [connect, lock]);

  useEffect(() => { if (keyStore.get()) bootstrap(); }, [bootstrap]);

  const refreshInfo = useCallback(async () => {
    const res = await api.ping(keyStore.get());
    setInfo(res.source);
    return res.source;
  }, []);

  const loadStorefront = useCallback(async () => {
    const cfg = await api.storefront();
    setStorefront(cfg);
    return cfg;
  }, []);

  useEffect(() => {
    if (boot === "ready") loadStorefront().catch(() => {});
  }, [boot, loadStorefront]);

  const value = useMemo(
    () => ({ key, info, boot, bootError, notice, storefront, setStorefront, loadStorefront, connect, bootstrap, refreshInfo, setInfo, signOut: () => lock("") }),
    [key, info, boot, bootError, notice, storefront, loadStorefront, connect, bootstrap, refreshInfo, lock]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
