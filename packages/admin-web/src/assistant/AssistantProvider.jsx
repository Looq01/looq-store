import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { GROUPS, OP_GROUP, normalizeResponse, trimContext } from "./ops";
import { adaptersFor, currentContext, isRegistered, subscribeAdapters } from "./store";

const Ctx = createContext(null);
export const useAssistant = () => useContext(Ctx);

const mid = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const QUEUE_TTL = 2 * 60 * 1000;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const TONES = [
  { value: "friendly", label: "Friendly" },
  { value: "premium", label: "Premium" },
  { value: "professional", label: "Professional" },
  { value: "playful", label: "Playful" },
  { value: "urgent", label: "Urgent / sale" },
  { value: "concise", label: "Short & plain" },
];

function friendlyError(e) {
  if (e?.name === "AbortError") return { text: "The assistant took too long to answer. Try again." };
  if (e?.status === 404 || e?.status === 501) return { text: "The AI assistant isn't available on this server yet." };
  if (e?.status === 429) return { text: "You're sending messages quickly — wait a few seconds and try again." };
  if (e?.status === 403) return { text: e.message || "AI is switched off for this store.", settings: true };
  if (e?.status === 0) return { text: e.message };
  return { text: e?.message || "The assistant couldn't answer." };
}

/** Run one op against the registered page adapters. `live` holds drafts already changed in this click; `touched` records each adapter's first "before". */
function runOp(op, live, touched) {
  const group = OP_GROUP[op.op];
  if (!group) return { status: "applied" };
  const regs = adaptersFor(group);
  if (!regs.length) return { status: "unmounted" };
  let reason = "";
  for (const reg of regs) {
    const a = reg.ref.current;
    if (!a) continue;
    if (a.readOnly) { reason = a.readOnlyReason || "This is read-only here"; continue; }
    const fn = a.reducers?.[op.op];
    if (fn) {
      const base = live.has(reg) ? live.get(reg) : a.draft;
      let r;
      try { r = fn(base, op); } catch { r = { skip: "That change couldn't be applied" }; }
      if (r?.skip) { reason = r.skip; continue; }
      if (!touched.has(reg)) touched.set(reg, base);
      live.set(reg, r.draft);
      a.setDraft(r.draft);
      return { status: "applied" };
    }
    const act = a.actions?.[op.op];
    if (act) {
      const r = act(op);
      if (r === true) return { status: "applied", noUndo: true };
      if (typeof r === "string") reason = r;
    }
  }
  return { status: "skipped", reason: reason || "That change doesn't fit what's open here" };
}

export function AssistantProvider({ children }) {
  const navigate = useNavigate();
  const { tenant } = useAdmin();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState(null); // "ai" | "demo" | null until the first answer
  const [tone, setTone] = useState("friendly");
  const ctl = useRef(null);
  const msgsRef = useRef(messages);
  msgsRef.current = messages;
  const last = useRef(null);
  const queue = useRef([]); // ops waiting for their page to mount: { msgId, pid, idx, group, at }

  useEffect(() => () => ctl.current?.abort(), []);
  useEffect(() => {
    const h = (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "j") { e.preventDefault(); setOpen((o) => !o); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const ask = useCallback(async (text, opts = {}) => {
    const content = (text || "").trim().slice(0, 1800);
    if (!content) return;
    if (opts.open !== false) setOpen(true);
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    last.current = { text, opts };
    const userMsg = { id: mid(), role: "user", content };
    const history = [...msgsRef.current.filter((m) => !m.failed), userMsg].slice(-20)
      .map((m) => ({ role: m.role, content: String(m.content || "").slice(0, 2000) }));
    if (opts.tone) history[history.length - 1].content = `[Tone: ${opts.tone}] ${history[history.length - 1].content}`.slice(0, 2000);
    setMessages((m) => [...m, userMsg]);
    setBusy(true);
    setError(null);

    const ctx = currentContext();
    const context = trimContext({ page: window.location.pathname, entityType: ctx?.entityType, entity: ctx?.entity, draft: ctx?.draft });
    const timer = setTimeout(() => c.abort(), 60000);
    try {
      const res = normalizeResponse(await api.assistant({ messages: history, context }, c.signal));
      setMode(res.mode);
      setMessages((m) => [...m, {
        id: mid(), role: "assistant", mode: res.mode, kind: opts.kind,
        content: res.reply || (res.proposals.length ? "Here's what I'd change:" : "I don't have a suggestion for that yet."),
        proposals: res.proposals.map((p) => ({ ...p, opState: {} })),
        suggestions: res.suggestions, dropped: res.dropped,
      }]);
    } catch (e) {
      if (e?.name === "AbortError" && ctl.current !== c) return; // superseded by a newer question
      setMessages((m) => m.map((x) => (x.id === userMsg.id ? { ...x, failed: true } : x)));
      setError(friendlyError(e));
    } finally {
      clearTimeout(timer);
      if (ctl.current === c) setBusy(false);
    }
  }, []);

  const retry = useCallback(() => {
    const l = last.current;
    if (!l) return;
    setMessages((m) => m.filter((x) => !x.failed));
    setTimeout(() => ask(l.text, l.opts), 0);
  }, [ask]);

  const clear = useCallback(() => { ctl.current?.abort(); setMessages([]); setError(null); setBusy(false); queue.current = []; }, []);

  const patchProposal = useCallback((msgId, pid, fn) => setMessages((ms) => ms.map((m) => (m.id !== msgId ? m : { ...m, proposals: m.proposals.map((p) => (p.id === pid ? fn(p) : p)) }))), []);
  const dismiss = useCallback((msgId, pid) => patchProposal(msgId, pid, (p) => ({ ...p, dismissed: true })), [patchProposal]);

  /** Apply selected ops of one or more proposals to the open pages' DRAFTS. Never saves. */
  const applyMany = useCallback((jobs) => {
    const live = new Map();
    const results = [];
    let applied = 0; let unmounted = 0;
    jobs.forEach(({ msgId, pid, idxs }) => {
      const prop = msgsRef.current.find((m) => m.id === msgId)?.proposals.find((p) => p.id === pid);
      if (!prop) return;
      const touched = new Map();
      const opState = {};
      idxs.forEach((i) => {
        const r = runOp(prop.ops[i], live, touched);
        opState[i] = r;
        if (r.status === "applied") applied += 1;
        if (r.status === "unmounted") unmounted += 1;
      });
      const undo = [...touched].map(([reg, before]) => ({ reg, before, after: live.get(reg) }));
      results.push({ msgId, pid, opState, undo });
    });
    results.forEach((r) => patchProposal(r.msgId, r.pid, (p) => ({ ...p, opState: { ...p.opState, ...r.opState }, undo: [...(p.undo || []), ...r.undo] })));
    if (applied) toast.success(`Applied ${applied} change${applied === 1 ? "" : "s"} to the draft — review it, then save.`);
    else if (!unmounted) toast.warning("Couldn't apply those changes to what's open.");
    return { applied, unmounted };
  }, [patchProposal]);

  const undo = useCallback((msgId, pid) => {
    const prop = msgsRef.current.find((m) => m.id === msgId)?.proposals.find((p) => p.id === pid);
    if (!prop?.undo?.length) return;
    const entries = [...prop.undo].reverse();
    const ok = entries.every((u) => isRegistered(u.reg) && u.reg.ref.current && same(u.reg.ref.current.draft, u.after));
    if (!ok) { toast.warning("The draft changed since — undo by hand so nothing you typed is lost."); return; }
    entries.forEach((u) => u.reg.ref.current.setDraft(u.before));
    patchProposal(msgId, pid, (p) => {
      const opState = { ...p.opState };
      Object.keys(opState).forEach((k) => { if (opState[k].status === "applied" && !opState[k].noUndo) delete opState[k]; });
      return { ...p, opState, undo: undefined };
    });
    toast.info("Undone.");
  }, [patchProposal]);

  /** Page not open: remember the op, go there, apply when its draft is ready. */
  const queueOp = useCallback((msgId, pid, idx) => {
    const prop = msgsRef.current.find((m) => m.id === msgId)?.proposals.find((p) => p.id === pid);
    const group = prop && OP_GROUP[prop.ops[idx]?.op];
    if (!group) return;
    queue.current.push({ msgId, pid, idx, group, at: Date.now() });
    patchProposal(msgId, pid, (p) => ({ ...p, opState: { ...p.opState, [idx]: { status: "queued" } } }));
    navigate(GROUPS[group].path);
  }, [navigate, patchProposal]);

  useEffect(() => subscribeAdapters(() => {
    if (!queue.current.length) return;
    setTimeout(() => {
      const now = Date.now();
      queue.current = queue.current.filter((q) => now - q.at < QUEUE_TTL);
      const ready = queue.current.filter((q) => adaptersFor(q.group).length);
      if (!ready.length) return;
      queue.current = queue.current.filter((q) => !ready.includes(q));
      const byProp = new Map();
      ready.forEach((q) => { const k = `${q.msgId}|${q.pid}`; if (!byProp.has(k)) byProp.set(k, { msgId: q.msgId, pid: q.pid, idxs: [] }); byProp.get(k).idxs.push(q.idx); });
      applyMany([...byProp.values()]);
    }, 60);
  }), [applyMany]);

  const value = useMemo(() => ({
    open, setOpen, toggle: () => setOpen((o) => !o), messages, busy, error, mode, tone, setTone,
    ask, retry, clear, applyMany, dismiss, undo, queueOp, aiOff: tenant?.features?.ai === false,
  }), [open, messages, busy, error, mode, tone, ask, retry, clear, applyMany, dismiss, undo, queueOp, tenant]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
