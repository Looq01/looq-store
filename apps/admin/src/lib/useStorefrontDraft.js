import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "@looq-store/shared/ui";
import { api } from "./api";
import { useAdmin } from "./context";
import { mergeConfig } from "./storefront";
import { errMsg, stable, useAsync, useUnsavedGuard } from "./util";

/**
 * Load the storefront config into an editable draft, track dirtiness and save through the existing
 * `PUT /api/admin/storefront` (which merges partial bodies). `toPayload(draft)` picks what to send.
 * `normalize(cfg)` can reshape the loaded config (for example drop empty pages).
 */
export function useStorefrontDraft({ toPayload, normalize } = {}) {
  const { setStorefront } = useAdmin();
  const q = useAsync(() => api.storefront(), []);
  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState(null);
  const [saving, setSaving] = useState(false);
  const [okFlag, setOkFlag] = useState(false);

  const prep = useCallback((cfg) => { const m = mergeConfig(cfg); return normalize ? normalize(m) : m; }, [normalize]);

  useEffect(() => {
    if (q.data && !saved) { const m = prep(q.data); setDraft(m); setSaved(m); }
  }, [q.data, saved, prep]);

  const dirty = useMemo(() => !!draft && !!saved && stable(draft) !== stable(saved), [draft, saved]);
  useUnsavedGuard(dirty);

  const set = useCallback((patch) => setDraft((d) => ({ ...d, ...patch })), []);
  const setIn = useCallback((key, patch) => setDraft((d) => ({ ...d, [key]: { ...d[key], ...patch } })), []);
  const discard = useCallback(() => setDraft(saved), [saved]);

  /** Returns the saved config, or null on failure (the error is toasted). */
  const save = useCallback(async (message = "Saved") => {
    setSaving(true);
    try {
      const body = toPayload ? toPayload(draft) : draft;
      const res = prep(await api.saveStorefront(body));
      setSaved(res); setDraft(res); setStorefront(mergeConfig(res)); setOkFlag(true);
      toast.success(message);
      return res;
    } catch (e) {
      toast.error(errMsg(e));
      return null;
    } finally { setSaving(false); }
  }, [draft, toPayload, prep, setStorefront]);

  const reload = useCallback(async () => {
    const res = prep(await api.storefront());
    setSaved(res); setDraft(res);
    return res;
  }, [prep]);

  return { q, draft, setDraft, saved, set, setIn, dirty, saving, okFlag, setOkFlag, save, discard, reload };
}
