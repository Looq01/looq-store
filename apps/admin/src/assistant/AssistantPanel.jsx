import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowArcLeft, ArrowSquareOut, Check, Copy, Megaphone, PaperPlaneRight, Sparkle, Trash, WarningCircle, X } from "@phosphor-icons/react";
import { Button, IconButton, toast } from "@looq-store/shared/ui";
import { Link } from "react-router-dom";
import { useAdmin } from "../lib/context";
import { copyText, useMedia } from "../lib/util";
import { MiniSelect, Pill } from "../components/common";
import { TONES, useAssistant } from "./AssistantProvider";
import { CONTEXT_LIMIT, GROUPS, OP_GROUP, changeRows, contextBytes, describeOp, show } from "./ops";
import { adaptersFor, currentContext, useAdapterVersion, useAssistantMeta } from "./store";
import { pageLabel, startersFor, usesTone } from "./starters";

export const PANEL_W = 420;

export function ModeTag({ mode }) {
  if (mode !== "demo") return null;
  return <Pill tone="warning" className="!px-2"><span title="No AI model is connected to this store yet — answers come from a built-in rule-based demo engine.">Demo AI</span></Pill>;
}

function Dots() {
  return (
    <span className="inline-flex items-center gap-1" role="status" aria-label="Thinking">
      {[0, 1, 2].map((i) => <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-ink-muted" animate={{ opacity: [0.25, 1, 0.25], y: [0, -2, 0] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />)}
    </span>
  );
}

/* ---------------------------------------------------------- diff rows */
function DiffRow({ row, readOnly }) {
  const hasBefore = row.before !== undefined;
  const copyable = readOnly && row.copy;
  return (
    <div className="min-w-0">
      {row.label && <p className="text-caption font-medium text-ink">{row.label}</p>}
      <div className="mt-0.5 overflow-hidden rounded-tile border border-border text-[13px] leading-5">
        {hasBefore && (
          <div className="flex gap-2 bg-danger/10 px-2.5 py-1.5"><span aria-hidden="true" className="select-none font-mono text-danger">−</span><span className="sr-only">Before: </span><span className="min-w-0 whitespace-pre-wrap break-words text-ink-muted line-through decoration-danger/40">{show(row.before)}</span></div>
        )}
        <div className="flex gap-2 bg-success/10 px-2.5 py-1.5">
          <span aria-hidden="true" className="select-none font-mono text-success">+</span><span className="sr-only">After: </span>
          <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-ink">{show(row.after)}</span>
          {copyable && <button type="button" aria-label={`Copy suggested ${row.label || "text"}`} onClick={async () => ((await copyText(row.copy)) ? toast.success("Copied") : toast.error("Couldn't copy"))} className="shrink-0 self-start rounded p-0.5 text-ink-muted hover:text-ink"><Copy size={14} /></button>}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ proposal */
function ProposalCard({ msg, p }) {
  const ai = useAssistant();
  const { info } = useAdmin();
  useAdapterVersion(); // re-render when pages mount/unmount
  const reduced = useReducedMotion();
  const readOnlyProducts = !!info && !info.capabilities?.catalogEdit;

  const meta = p.ops.map((op, i) => {
    const group = OP_GROUP[op.op];
    const st = p.opState[i]?.status;
    const regs = group ? adaptersFor(group) : [];
    const productReadOnly = op.op === "set_product_copy" && readOnlyProducts;
    return { op, i, group, st, mounted: regs.length > 0, adapter: regs[0]?.ref.current, productReadOnly,
      selectable: !!group && !productReadOnly && regs.length > 0 && st !== "applied" && st !== "queued" };
  });
  const [picked, setPicked] = useState(() => new Set(meta.filter((m) => m.group && !m.productReadOnly).map((m) => m.i)));
  const toggle = (i) => setPicked((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const chosen = meta.filter((m) => m.selectable && picked.has(m.i)).map((m) => m.i);
  const anyApplied = meta.some((m) => m.st === "applied");
  const canUndo = !!p.undo?.length;
  const bannerIdx = msg.kind === "promotion" ? meta.filter((m) => m.op.op === "add_home_section" && m.selectable).map((m) => m.i) : [];

  if (p.dismissed) return <p className="rounded-card border border-dashed border-border px-3 py-2 text-caption text-ink-muted">Dismissed “{p.title}”.</p>;

  return (
    <motion.section initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} aria-label={p.title}
      className={`rounded-card border bg-surface p-3 ${anyApplied ? "border-success/40" : msg.kind === "promotion" ? "border-accent/40" : "border-border"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {msg.kind === "promotion" && <p className="mb-0.5 flex items-center gap-1 text-caption font-semibold uppercase tracking-wide text-accent-strong"><Megaphone size={13} aria-hidden="true" /> Promotion draft</p>}
          <h4 className="text-label font-semibold text-ink">{p.title}</h4>
        </div>
        {anyApplied && <Pill tone="success"><Check size={12} weight="bold" aria-hidden="true" /> Applied to draft</Pill>}
      </div>

      <ul className="mt-2.5 flex flex-col gap-3">
        {meta.map((m) => {
          const rows = changeRows(m.op, m.adapter ? { ...m.adapter } : undefined);
          const state = p.opState[m.i];
          return (
            <li key={m.i} className="flex items-start gap-2">
              {m.selectable && (
                <input type="checkbox" checked={picked.has(m.i)} onChange={() => toggle(m.i)} aria-label={`Include: ${describeOp(m.op)}`} className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[var(--ls-ink)]" />
              )}
              {m.st === "applied" && <Check size={16} weight="bold" className="mt-0.5 shrink-0 text-success" aria-label="Applied" />}
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <p className="text-body text-ink">{describeOp(m.op)}</p>
                {m.op.op === "note" ? (
                  <p className="whitespace-pre-wrap break-words rounded-tile bg-tile px-2.5 py-1.5 text-[13px] text-ink">{m.op.text}</p>
                ) : rows.map((r, k) => <DiffRow key={k} row={r} readOnly={m.productReadOnly} />)}
                {m.productReadOnly && <p className="text-caption text-ink-muted">Products come from {info?.label || "your source"} — edit them there. Copy the text instead.</p>}
                {state?.status === "skipped" && <p role="alert" className="flex items-start gap-1.5 text-caption text-danger"><WarningCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />{state.reason}</p>}
                {state?.status === "queued" && <p className="text-caption text-ink-muted">Opening {GROUPS[m.group].label}… it will be applied once the page is ready.</p>}
                {m.group && !m.mounted && m.st !== "applied" && m.st !== "queued" && !m.productReadOnly && (
                  <div><Button size="sm" variant="secondary" icon={ArrowSquareOut} onClick={() => ai.queueOp(msg.id, p.id, m.i)}>Open {GROUPS[m.group].label} to apply</Button></div>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {anyApplied && <p className="mr-auto text-caption text-ink-muted">Only your draft changed. Save it yourself when you're happy.</p>}
        {canUndo && <Button size="sm" variant="ghost" icon={ArrowArcLeft} onClick={() => ai.undo(msg.id, p.id)}>Undo</Button>}
        {!anyApplied && <Button size="sm" variant="ghost" onClick={() => ai.dismiss(msg.id, p.id)}>Dismiss</Button>}
        {bannerIdx.length > 0 && <Button size="sm" variant="secondary" onClick={() => ai.applyMany([{ msgId: msg.id, pid: p.id, idxs: bannerIdx }])}>Add banner to homepage draft</Button>}
        {chosen.length > 0 || !anyApplied ? (
          <Button size="sm" disabled={chosen.length === 0} disabledReason={meta.every((m) => !m.group) ? "Nothing here to apply" : "Select a change you can apply here"}
            onClick={() => ai.applyMany([{ msgId: msg.id, pid: p.id, idxs: chosen }])}>
            Apply{chosen.length && chosen.length < meta.filter((m) => m.group).length ? ` ${chosen.length}` : ""} to draft
          </Button>
        ) : null}
      </div>
    </motion.section>
  );
}

/* -------------------------------------------------------------- panel */
function PanelBody({ onClose }) {
  const ai = useAssistant();
  const { pathname } = useLocation();
  const meta = useAssistantMeta();
  const [text, setText] = useState("");
  const [promo, setPromo] = useState(false);
  const [promoText, setPromoText] = useState("");
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const reduced = useReducedMotion();
  const entityType = meta?.entityType;
  const starters = useMemo(() => startersFor(pathname, entityType), [pathname, entityType]);
  const toneOn = usesTone(pathname, entityType);
  const kb = useMemo(() => {
    const c = currentContext();
    return c ? Math.max(0.1, contextBytes({ page: pathname, entityType: c.entityType, entity: c.entity, draft: c.draft }) / 1000) : 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta, pathname, ai.messages.length]);

  useEffect(() => { const t = setTimeout(() => inputRef.current?.focus(), 260); return () => clearTimeout(t); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "end" }); }, [ai.messages.length, ai.busy, ai.error, reduced]);

  const send = (t, o = {}) => ai.ask(t, { tone: toneOn ? ai.tone : undefined, ...o });
  const submit = (e) => { e?.preventDefault(); if (!text.trim() || ai.busy || ai.aiOff) return; send(text); setText(""); };
  const sendPromo = (e) => { e.preventDefault(); if (!promoText.trim() || ai.busy) return; send(`Draft a promotion: ${promoText.trim()}. Include a homepage banner, a direct ad and a note with the rules and dates.`, { kind: "promotion" }); setPromoText(""); setPromo(false); };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-3">
        <span className="grid h-8 w-8 place-items-center rounded-tile bg-ink text-bg" aria-hidden="true"><Sparkle size={18} weight="fill" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-[1.0625rem] font-semibold leading-5 text-ink">Ask AI <ModeTag mode={ai.mode} /></h2>
          <p className="truncate text-caption text-ink-muted">Suggests — you decide. Only your draft changes.</p>
        </div>
        {ai.messages.length > 0 && <IconButton icon={Trash} label="Clear conversation" size="sm" onClick={ai.clear} />}
        <IconButton icon={X} label="Close Ask AI" size="sm" onClick={onClose} />
      </header>

      <div className="flex shrink-0 flex-col gap-2 border-b border-border bg-tile/50 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5 text-caption" aria-label="What the assistant can see">
          <span className="text-ink-muted">AI can see</span>
          <Pill tone="ink">{pageLabel(pathname)}</Pill>
          {meta?.entityType && <Pill>{meta.label ? `${meta.entityType}: ${meta.label}` : meta.entityType}</Pill>}
          {meta?.hasDraft && <Pill tone="accent" className="tabular-nums">Draft · {kb.toFixed(1)} of {CONTEXT_LIMIT / 1000} KB</Pill>}
          {meta?.readOnly && <Pill tone="warning">Read-only</Pill>}
          {!meta && <span className="text-ink-muted">only this page's name</span>}
        </div>
        {toneOn && (
          <label className="flex items-center gap-2 text-caption text-ink-muted">Tone for rewrites
            <MiniSelect aria-label="Tone for rewrites" value={ai.tone} onChange={ai.setTone} options={TONES} className="!h-8 !w-auto max-w-[11rem] flex-1" />
          </label>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-live="polite" aria-relevant="additions">
        {ai.aiOff && (
          <div className="mb-4 rounded-card border border-warning/30 bg-warning/10 p-3 text-body text-ink">
            AI is switched off for this store. <Link to="/settings/store" onClick={onClose} className="font-semibold underline underline-offset-4">Turn it on in Settings → Store</Link>.
          </div>
        )}
        {ai.messages.length === 0 && !ai.busy ? (
          <div className="flex flex-col items-start gap-3 py-1">
            <p className="text-body text-ink">Hi! I can see what you're editing on this page. Pick a starting point or ask anything.</p>
            <ul className="flex flex-wrap gap-2" aria-label="Starter suggestions">
              {starters.map((s) => (
                <li key={s.label}><button type="button" disabled={ai.aiOff} onClick={() => send(s.prompt)} className="rounded-pill border border-border bg-surface px-3.5 py-1.5 text-label text-ink transition-colors hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50">{s.label}</button></li>
              ))}
              <li><button type="button" disabled={ai.aiOff} onClick={() => setPromo(true)} className="inline-flex items-center gap-1.5 rounded-pill border border-accent/40 bg-accent-soft px-3.5 py-1.5 text-label text-ink transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50"><Megaphone size={14} aria-hidden="true" /> Draft a promotion</button></li>
            </ul>
          </div>
        ) : (
          <ul className="flex flex-col gap-4">
            {ai.messages.map((m) => (
              <li key={m.id} className={m.role === "user" ? "flex justify-end" : "flex"}>
                {m.role === "user" ? (
                  <p className="max-w-[88%] whitespace-pre-wrap break-words rounded-card rounded-br-sm bg-ink px-3.5 py-2 text-body text-bg">{m.content}</p>
                ) : (
                  <div className="flex w-full min-w-0 flex-col gap-2.5">
                    <p className="whitespace-pre-wrap break-words text-body text-ink">{m.content}</p>
                    {m.proposals?.map((p) => <ProposalCard key={p.id} msg={m} p={p} />)}
                    {m.dropped > 0 && <p className="text-caption text-ink-muted">{m.dropped} suggested change{m.dropped === 1 ? " was" : "s were"} skipped (unknown or unsafe).</p>}
                    {m.suggestions?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">{m.suggestions.map((s) => <button key={s} type="button" disabled={ai.busy} onClick={() => send(s)} className="rounded-pill border border-border bg-surface px-3 py-1 text-caption text-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50">{s}</button>)}</div>
                    )}
                  </div>
                )}
              </li>
            ))}
            {ai.busy && <li className="flex items-center gap-2 text-caption text-ink-muted"><Dots /> Thinking…</li>}
            {ai.error && (
              <li role="alert" className="rounded-card border border-danger/30 bg-danger/10 p-3">
                <p className="flex items-start gap-2 text-body text-ink"><WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />{ai.error.text}</p>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="secondary" onClick={ai.retry}>Try again</Button>
                  {ai.error.settings && <Link to="/settings/store" onClick={onClose}><Button size="sm" variant="ghost">Store settings</Button></Link>}
                </div>
              </li>
            )}
          </ul>
        )}
        <AnimatePresence initial={false}>
          {promo && (
            <motion.form onSubmit={sendPromo} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-4 overflow-hidden rounded-card border border-accent/30 bg-accent-soft">
              <div className="p-3">
                <label className="mb-1 block text-caption font-medium text-ink" htmlFor="promo-in">Describe the promotion in one sentence</label>
                <div className="flex gap-1.5">
                  <input id="promo-in" autoFocus value={promoText} onChange={(e) => setPromoText(e.target.value)} maxLength={300} placeholder="Diwali 20% off on electronics this weekend" className="h-9 min-w-0 flex-1 rounded-tile border border-border bg-surface px-2.5 text-[14px] outline-none placeholder:text-ink-muted focus:border-ink focus:ring-2 focus:ring-ink/20" />
                  <Button size="sm" type="submit" disabled={!promoText.trim() || ai.busy}>Draft</Button>
                  <IconButton icon={X} label="Cancel" size="sm" onClick={() => setPromo(false)} />
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
        <div ref={endRef} />
      </div>

      {ai.messages.length > 0 && (
        <div className="no-scrollbar flex shrink-0 gap-1.5 overflow-x-auto border-t border-border/60 px-4 py-2">
          {starters.slice(0, 3).map((s) => <button key={s.label} type="button" disabled={ai.busy || ai.aiOff} onClick={() => send(s.prompt)} className="shrink-0 rounded-pill border border-border bg-surface px-3 py-1 text-caption text-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50">{s.label}</button>)}
          <button type="button" disabled={ai.busy || ai.aiOff} onClick={() => setPromo(true)} className="inline-flex shrink-0 items-center gap-1 rounded-pill border border-accent/40 bg-accent-soft px-3 py-1 text-caption text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50"><Megaphone size={12} aria-hidden="true" /> Promotion</button>
        </div>
      )}

      <form onSubmit={submit} className="shrink-0 border-t border-border bg-surface p-3" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="flex items-end gap-2 rounded-card border border-border bg-surface p-1.5 focus-within:border-ink focus-within:ring-2 focus-within:ring-ink/20">
          <textarea ref={inputRef} rows={1} value={text} disabled={ai.aiOff} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e); }}
            aria-label="Message the assistant" placeholder="Ask AI…" maxLength={1800}
            className="max-h-32 min-h-[2.25rem] flex-1 resize-none bg-transparent px-2 py-1.5 text-[16px] leading-5 text-ink outline-none placeholder:text-ink-muted disabled:opacity-60" />
          <button type="submit" aria-label="Send" disabled={!text.trim() || ai.busy || ai.aiOff} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-bg transition-opacity disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"><PaperPlaneRight size={17} weight="fill" aria-hidden="true" /></button>
        </div>
        <p className="mt-1.5 text-center text-caption text-ink-muted">Enter to send · Shift+Enter for a new line · Ctrl/⌘+J to toggle</p>
      </form>
    </div>
  );
}

export default function AssistantPanel() {
  const { open, setOpen } = useAssistant();
  const wide = useMedia("(min-width: 1024px)");
  const reduced = useReducedMotion();
  const opener = useRef(null);

  // dock: push the admin layout (and drawers) left while the panel is open on desktop
  useEffect(() => {
    document.documentElement.style.setProperty("--ai-w", `${open && wide ? PANEL_W : 0}px`);
    return () => document.documentElement.style.setProperty("--ai-w", "0px");
  }, [open, wide]);

  useEffect(() => {
    if (!open) return undefined;
    opener.current = document.activeElement;
    return () => { const o = opener.current; if (o && o !== document.body) o.focus?.(); };
  }, [open]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.aside
          role="complementary"
          aria-label="Ask AI assistant"
          initial={reduced ? { opacity: 0 } : wide ? { x: PANEL_W } : { y: "100%" }}
          animate={{ x: 0, y: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : wide ? { x: PANEL_W } : { y: "100%" }}
          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 38 }}
          onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } }}
          className="fixed inset-0 z-[950] bg-surface font-inter text-ink lg:left-auto lg:w-[420px] lg:border-l lg:border-border lg:shadow-float"
        >
          <PanelBody onClose={() => setOpen(false)} />
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body
  );
}

/** Header launcher. */
export function AskAIButton() {
  const { open, toggle, mode } = useAssistant();
  return (
    <button
      type="button" onClick={toggle} aria-pressed={open} aria-label="Ask AI" title="Ask AI (Ctrl/⌘+J)"
      className={`ls-hit inline-flex h-9 items-center gap-1.5 rounded-pill px-3 text-label outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink ${open ? "bg-ink text-bg" : "text-ink hover:bg-tile"}`}
    >
      <Sparkle size={17} weight="fill" aria-hidden="true" /><span className="hidden sm:inline">Ask AI</span>
      {mode === "demo" && !open && <span className="hidden rounded-pill bg-warning/15 px-1.5 text-[10px] font-semibold text-warning md:inline">Demo</span>}
    </button>
  );
}
