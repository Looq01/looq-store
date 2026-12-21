/**
 * Tiny module-level registry so any page can say (a) what the assistant can SEE (useAssistantContext) and
 * (b) how a proposal can be APPLIED to its draft (useAssistantApplier). No provider needed to register.
 */
import { useEffect, useId, useRef, useSyncExternalStore } from "react";

const S = {
  ctx: new Map(), // id -> { priority, seq, ctx }
  adapters: new Map(), // id -> { id, group, priority, seq, ref }
  seq: 0,
  meta: { key: "", value: null },
  metaSubs: new Set(),
  adapterVersion: 0,
  adapterSubs: new Set(),
};

const best = () => {
  let b = null;
  S.ctx.forEach((r) => { if (!b || r.priority > b.priority || (r.priority === b.priority && r.seq > b.seq)) b = r; });
  return b;
};
const publishMeta = () => {
  const b = best();
  const c = b?.ctx;
  const key = c ? `${c.entityType || ""}|${c.label || ""}|${c.draft !== undefined ? 1 : 0}|${c.readOnly ? 1 : 0}|${c.readOnlyReason || ""}` : "";
  if (key === S.meta.key) return;
  S.meta = { key, value: c ? { entityType: c.entityType, label: c.label, hasDraft: c.draft !== undefined, readOnly: !!c.readOnly, readOnlyReason: c.readOnlyReason } : null };
  S.metaSubs.forEach((f) => f());
};
const notifyAdapters = () => { S.adapterVersion += 1; S.adapterSubs.forEach((f) => f()); };

/** Latest full context of the most relevant registration: { entityType?, entity?, draft?, label?, readOnly? } | null */
export const currentContext = () => best()?.ctx || null;

/**
 * Page registers what it is editing.
 * ctx = { entityType: "mapping"|"homepage"|"storefront"|"ads"|"product"|"order", entity?, draft?, label?, readOnly?, readOnlyReason? } or null.
 * Higher `priority` wins (a drawer over its page).
 */
export function useAssistantContext(ctx, priority = 0) {
  const id = useId();
  useEffect(() => {
    if (ctx) {
      const prev = S.ctx.get(id);
      S.ctx.set(id, { priority, seq: prev?.seq ?? ++S.seq, ctx });
    } else S.ctx.delete(id);
    publishMeta();
  });
  useEffect(() => () => { S.ctx.delete(id); publishMeta(); }, [id]);
}

const subMeta = (f) => { S.metaSubs.add(f); return () => S.metaSubs.delete(f); };
export const useAssistantMeta = () => useSyncExternalStore(subMeta, () => S.meta.value, () => null);

/**
 * Page registers how ops are applied to ITS draft (pass null while the draft isn't loaded).
 * adapter = { draft, setDraft, reducers?: { [op]: (draft, op) => ({draft}|{skip}) }, actions?: { [op]: (op) => true|string },
 *             readOnly?, readOnlyReason?, peek?(op) -> current values for the diff }
 * The latest adapter is read at apply time, so inline closures are fine.
 */
export function useAssistantApplier(group, adapter, priority = 0) {
  const id = useId();
  const ref = useRef(adapter);
  ref.current = adapter;
  const on = !!adapter;
  useEffect(() => {
    if (!on) return undefined;
    const reg = { id, group, priority, seq: ++S.seq, ref };
    S.adapters.set(id, reg);
    notifyAdapters();
    return () => { S.adapters.delete(id); notifyAdapters(); };
  }, [on, group, priority, id]);
}

export const adaptersFor = (group) =>
  [...S.adapters.values()].filter((r) => r.group === group && r.ref.current).sort((a, b) => b.priority - a.priority || b.seq - a.seq);
export const isRegistered = (reg) => S.adapters.get(reg.id) === reg;
export const subscribeAdapters = (f) => { S.adapterSubs.add(f); return () => S.adapterSubs.delete(f); };
export const useAdapterVersion = () => useSyncExternalStore(subscribeAdapters, () => S.adapterVersion, () => 0);
