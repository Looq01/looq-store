/**
 * Shopping assistant state (tiny external store, no provider): chat history per session, busy/typing, open state.
 * Only the chat text + a small page context are sent to the API (see api.assistant).
 */
import { useSyncExternalStore } from "react";
import { api } from "../lib/api";

const KEY = "looq.assistant.v1";
const MAX_KEPT = 40;
const MAX_SENT = 12;
const MAX_LEN = 500;

const load = () => {
  try {
    const v = JSON.parse(window.sessionStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-MAX_KEPT) : [];
  } catch { return []; }
};
const persist = (messages) => {
  try { window.sessionStorage.setItem(KEY, JSON.stringify(messages.filter((m) => !m.pending).slice(-MAX_KEPT))); } catch { /* private mode */ }
};

let state = { open: false, everOpened: false, messages: typeof window === "undefined" ? [] : load(), busy: false, prompt: "" };
const listeners = new Set();
const set = (patch) => {
  state = { ...state, ...patch };
  if (patch.messages && !state.busy) persist(state.messages);
  listeners.forEach((l) => l());
};
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const getAssistantState = () => state;
/** `useAssistant((s) => s.open)`: selector must return a primitive or an existing reference. */
export const useAssistant = (selector) => useSyncExternalStore(subscribe, () => selector(state), () => selector(state));

let ctrl = null;
let typer = null;
let seq = 0;
const nid = () => `m${Date.now().toString(36)}${(seq += 1)}`;

export function openAssistant(prompt = "") { set({ open: true, everOpened: true, prompt: prompt || "" }); }
export function closeAssistant() { set({ open: false }); }
export const takePrompt = () => { const p = state.prompt; if (p) state = { ...state, prompt: "" }; return p; };

export function stopAssistant() {
  ctrl?.abort();
  if (typer) {
    clearInterval(typer.timer);
    const t = typer;
    typer = null;
    // keep what was typed so far, still show cards / chips that already arrived
    set({ busy: false, messages: state.messages.map((m) => (m.id === t.id ? { ...t.final, content: t.final.content.slice(0, t.shown), stopped: t.shown < t.final.content.length, pending: false } : m)) });
  }
}

export function clearAssistant() {
  stopAssistant();
  set({ messages: [], busy: false });
  persist([]);
}

const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
/** Accept only what we know how to render; never trust shapes from the network. */
function normalise(r) {
  const reply = str(r?.reply, 4000).trim();
  if (!reply) throw new Error("empty");
  const products = Array.isArray(r.products) ? [...new Set(r.products.filter((x) => typeof x === "string" && x))].slice(0, 8) : [];
  const actions = (Array.isArray(r.actions) ? r.actions : [])
    .filter((a) => a && ["apply_filters", "open_product", "add_to_cart"].includes(a.type) && a.payload && typeof a.payload === "object")
    .slice(0, 4).map((a) => ({ type: a.type, payload: a.payload, label: str(a.label, 80) }));
  const suggestions = (Array.isArray(r.suggestions) ? r.suggestions : []).filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, 80)).slice(0, 4);
  return { content: reply, products, actions, suggestions, mode: r.mode === "llm" || r.mode === "ai" ? "llm" : "demo" };
}

function typeOut(id, final) {
  const text = final.content;
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const done = () => { typer = null; set({ busy: false, messages: state.messages.map((m) => (m.id === id ? { id, role: "assistant", ...final, pending: false } : m)) }); };
  if (reduced || text.length < 12) { done(); return; }
  const step = Math.max(2, Math.ceil(text.length / 90));
  typer = { id, final: { id, role: "assistant", ...final }, shown: 0, timer: 0 };
  typer.timer = setInterval(() => {
    if (!typer) return;
    typer.shown = Math.min(text.length, typer.shown + step);
    if (typer.shown >= text.length) { clearInterval(typer.timer); done(); return; }
    set({ messages: state.messages.map((m) => (m.id === id ? { ...m, content: text.slice(0, typer.shown), pending: true } : m)) });
  }, 24);
}

/** Send a user message with the current page context. Resolves when the reply has fully arrived (typing continues after). */
export async function sendAssistant(text, context) {
  const content = String(text || "").trim().slice(0, MAX_LEN);
  if (!content || state.busy) return;
  const id = nid();
  const history = [...state.messages.filter((m) => !m.pending && !m.error && !m.stopped), { role: "user", content }];
  const user = { id: nid(), role: "user", content };
  set({ open: true, everOpened: true, busy: true, messages: [...state.messages.filter((m) => !m.error), user, { id, role: "assistant", content: "", pending: true }] });
  ctrl = new AbortController();
  const mine = ctrl;
  const body = { messages: history.slice(-MAX_SENT).map((m) => ({ role: m.role, content: m.content.slice(0, 1000) })), context };
  try {
    const res = normalise(await api.assistant(body, { signal: mine.signal }));
    if (mine.signal.aborted) return;
    typeOut(id, res);
  } catch (e) {
    if (mine.signal.aborted || e?.name === "AbortError") {
      set({ busy: false, messages: state.messages.map((m) => (m.id === id ? { id, role: "assistant", content: "", stopped: true } : m)) });
      return;
    }
    const unavailable = e?.status === 404 || e?.status === 501;
    set({ busy: false, messages: state.messages.map((m) => (m.id === id ? { id, role: "assistant", content: unavailable ? "The shopping assistant isn't available on this store yet." : e?.status === 429 ? "I'm getting a lot of questions right now. Please try again in a moment." : "I couldn't reach the assistant. Check your connection and try again.", error: true, retry: unavailable ? "" : content } : m)) });
  }
}
