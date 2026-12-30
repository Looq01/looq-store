import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEFAULT_ADS } from "@looq-store/shared";
import { api } from "../lib/api";
import { useSWR } from "../lib/swr";
import { useStore } from "../store/StoreProvider";
import { ensureGoogleConsentDefault, readConsent, updateGoogleConsent, writeConsent } from "./consent";

const Ctx = createContext(null);
const OFF = { config: { ...DEFAULT_ADS, enabled: false, placements: [] }, ready: false, consent: null, consentOk: false, bannerVisible: false, canSettings: false, accept() {}, reject() {}, save() {}, openSettings() {}, closeSettings() {} };
export const useAds = () => useContext(Ctx) || OFF;

const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
function mergeAds(base, patch) {
  if (!isObj(patch)) return base;
  const out = { ...base, ...patch };
  for (const k of ["consent", "google", "thirdparty"]) out[k] = { ...(base[k] || {}), ...(isObj(patch[k]) ? patch[k] : {}) };
  if (Array.isArray(patch.placements)) out.placements = patch.placements;
  return out;
}

/** Loads GET /api/ads/config once; no config / failure => ads are simply off. Owns the consent choice. */
export default function AdsProvider({ children }) {
  const { previewAds } = useStore();
  const { data, error } = useSWR("ads:config", () => api.adsConfig(), { ttl: 10 * 60 * 1000 });
  const [consent, setConsent] = useState(() => readConsent());
  const [reopen, setReopen] = useState(false);

  const config = useMemo(() => {
    const remote = data && isObj(data) ? mergeAds({ ...DEFAULT_ADS, enabled: false, placements: [] }, data) : null;
    if (previewAds && isObj(previewAds)) return mergeAds(remote || DEFAULT_ADS, previewAds);
    return remote || { ...DEFAULT_ADS, enabled: false, placements: [] };
  }, [data, previewAds]);

  // only partner networks set cookies; our own direct and sponsored slots don't, so a shop without partners asks nothing
  const partners = !!config.google?.enabled || !!config.thirdparty?.enabled;
  const needsConsent = !!config.enabled && !!config.consent?.required && partners;
  const consentOk = !needsConsent || consent?.ads === true;

  useEffect(() => {
    if (config.enabled && config.consent?.googleConsentMode && config.google?.enabled) {
      ensureGoogleConsentDefault();
      if (consent) updateGoogleConsent(consent.ads);
    }
  }, [config.enabled, config.consent?.googleConsentMode, config.google?.enabled, consent]);

  const choose = useCallback((ads) => { setConsent(writeConsent(ads)); setReopen(false); }, []);
  const value = useMemo(() => ({
    config,
    ready: !!data || !!error || !!previewAds,
    consent,
    consentOk,
    bannerVisible: needsConsent && (!consent || reopen),
    canSettings: needsConsent,
    accept: () => choose(true),
    reject: () => choose(false),
    save: choose,
    openSettings: () => setReopen(true),
    closeSettings: () => setReopen(false),
  }), [config, data, error, previewAds, consent, consentOk, needsConsent, reopen, choose]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
