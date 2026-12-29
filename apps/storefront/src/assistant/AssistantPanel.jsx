import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUp, Package, Sparkle, Stop, Trash, X } from "@phosphor-icons/react";
import { toast } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { available, exampleBudget } from "../lib/format";
import { useStore } from "../store/StoreProvider";
import useMediaQuery from "../hooks/useMediaQuery";
import { closeAssistant, clearAssistant, sendAssistant, stopAssistant, takePrompt, useAssistant } from "./store";
import { buildContext, describeFilters, filtersUrl, starters } from "./context";
import { getPageProductId } from "./page";
import RichText from "./RichText";
import ProductMini from "./ProductMini";
import OrderPreview from "./OrderPreview";

const FOCUSABLE = 'a[href],button:not([disabled]),textarea,[tabindex]:not([tabindex="-1"])';
const chipCls = "inline-flex min-h-8 items-center rounded-pill border border-border bg-surface px-3 py-1 text-left text-[13px] text-ink transition-colors hover:border-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink";

/* ---------- products referenced by answers (fetched by id, cached for the session) ---------- */
const cache = new Map();
async function loadProducts(ids) {
  const need = ids.filter((id) => !cache.has(id));
  if (need.length) {
    try {
      const r = await api.products({ ids: need.join(","), limit: Math.min(60, need.length) });
      for (const p of r?.items || []) { cache.set(p.id, p); cache.set(p.handle, p); }
    } catch { /* cards simply don't render */ }
  }
  return ids.map((id) => cache.get(id)).filter(Boolean);
}
function useProducts(ids) {
  const key = ids.join(",");
  const [list, setList] = useState(() => ids.map((i) => cache.get(i)).filter(Boolean));
  useEffect(() => {
    let live = true;
    if (!ids.length) { setList([]); return undefined; }
    loadProducts(ids).then((l) => { if (live) setList(l); });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return list;
}

function Compare({ products }) {
  const { money } = useStore();
  const [a, b] = products;
  const keys = [...new Set([...Object.keys(a.attributes || {}), ...Object.keys(b.attributes || {})])].filter((k) => a.attributes?.[k] || b.attributes?.[k]).slice(0, 6);
  const rows = [
    ["Price", money(a.price, a.currency), money(b.price, b.currency)],
    a.brand || b.brand ? ["Brand", a.brand || "–", b.brand || "–"] : null,
    a.rating || b.rating ? ["Rating", a.rating ? `${a.rating}★` : "–", b.rating ? `${b.rating}★` : "–"] : null,
    a.discountPercent || b.discountPercent ? ["Discount", a.discountPercent ? `${a.discountPercent}%` : "–", b.discountPercent ? `${b.discountPercent}%` : "–"] : null,
    ...keys.map((k) => [k, a.attributes?.[k] || "–", b.attributes?.[k] || "–"]),
  ].filter(Boolean);
  return (
    <div className="mt-2 overflow-x-auto rounded-tile border border-border bg-surface">
      <table className="w-full min-w-[320px] border-collapse text-left text-[12px]">
        <caption className="sr-only">Comparison</caption>
        <thead><tr className="border-b border-border"><th className="w-[22%] p-2" /><th className="p-2 font-semibold text-ink"><span className="line-clamp-2">{a.title}</span></th><th className="p-2 font-semibold text-ink"><span className="line-clamp-2">{b.title}</span></th></tr></thead>
        <tbody>{rows.map(([k, x, y]) => <tr key={k} className="border-b border-border last:border-0"><th scope="row" className="p-2 font-medium text-ink-muted">{k}</th><td className="p-2 text-ink">{x}</td><td className="p-2 text-ink">{y}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

function Dots() {
  return <span className="inline-flex items-center gap-1 py-1" role="status" aria-label="Thinking">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-muted" style={{ animationDelay: `${i * 120}ms` }} />)}</span>;
}

const Message = memo(function Message({ m, prev, last, desktop, onSend, onRetry, dismiss }) {
  const navigate = useNavigate();
  const loc = useLocation();
  const { money, addItem } = useStore();
  const products = useProducts(m.products || []);
  const wantsCompare = products.length === 2 && /compar|\bvs\b|versus|differen|better/i.test(prev?.content || "");
  const nav = () => { if (!desktop) dismiss(); };

  const run = async (a) => {
    try {
      if (a.type === "apply_filters") {
        navigate(filtersUrl(a.payload, loc));
        toast.success("Filters applied");
        nav();
        return;
      }
      const id = a.payload.productId || a.payload.handle;
      if (!id) return;
      let prod = cache.get(id) || (await loadProducts([id]))[0];
      if (!prod) prod = await api.product(id).catch(() => null);
      if (!prod) { toast.error("I couldn't find that product."); return; }
      const page = `/product/${encodeURIComponent(prod.handle)}`;
      if (a.type === "open_product") { navigate(page); nav(); return; }
      const variant = prod.variants.find((v) => v.id === a.payload.variantId) || (prod.variants.length === 1 ? prod.variants[0] : null);
      if (!variant || !available(variant)) { navigate(page); toast.info("Choose your options first."); nav(); return; }
      await addItem(prod, variant, Math.max(1, Math.min(10, Number(a.payload.qty) || 1)));
    } catch { toast.error("Something went wrong. Please try again."); }
  };
  const labelFor = (a) => {
    if (a.label) return a.label;
    if (a.type === "apply_filters") { const d = describeFilters(a.payload, money); return d.length ? `Apply: ${d.slice(0, 4).join(" · ")}` : "Apply these filters"; }
    const p = cache.get(a.payload.productId || a.payload.handle);
    return a.type === "open_product" ? (p ? `Open ${p.title}` : "Open product") : (p ? `Add ${p.title} to bag` : "Add to bag");
  };

  if (m.role === "user") {
    return <div className="flex justify-end"><p className="max-w-[85%] whitespace-pre-wrap break-words rounded-[18px] rounded-br-[6px] bg-ink px-4 py-2.5 text-body text-bg">{m.content}</p></div>;
  }
  const orderHelp = last && !m.pending && /order|track|deliver|refund|return|shipping/i.test(`${prev?.content || ""} ${m.content}`);
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="max-w-[92%] rounded-[18px] rounded-bl-[6px] bg-tile px-4 py-2.5 text-body text-ink">
        {m.content ? <RichText text={m.content} onLink={nav} /> : m.stopped ? <span className="italic text-ink-muted">Stopped</span> : <Dots />}
        {m.pending && m.content && <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-ink" aria-hidden="true" />}
        {m.error && m.retry && <button type="button" onClick={() => onRetry(m.retry)} className="mt-2 block text-label font-semibold text-accent underline underline-offset-2">Try again</button>}
      </div>
      {!m.pending && products.length > 0 && (
        <div className="-mx-4 w-[calc(100%+2rem)] max-w-none">
          <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto px-4 pb-1" role="list" aria-label="Suggested products">
            {products.map((p) => <div key={p.id} role="listitem"><ProductMini product={p} onNavigate={nav} /></div>)}
          </div>
          {wantsCompare && <div className="px-4"><Compare products={products} /></div>}
        </div>
      )}
      {!m.pending && (m.actions?.length > 0 || orderHelp) && (
        <div className="flex flex-wrap gap-2">
          {(m.actions || []).map((a, i) => <button key={i} type="button" onClick={() => run(a)} className="inline-flex min-h-9 max-w-full items-center rounded-tile bg-ink px-3.5 py-1.5 text-left text-[13px] font-semibold text-bg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"><span className="line-clamp-2">{labelFor(a)}</span></button>)}
          {orderHelp && <Link to="/track" onClick={nav} className="inline-flex min-h-9 items-center gap-1.5 rounded-tile border border-ink px-3.5 py-1.5 text-[13px] font-semibold text-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"><Package size={15} aria-hidden="true" /> Track an order</Link>}
        </div>
      )}
      {last && !m.pending && m.suggestions?.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Follow-up questions">
          {m.suggestions.map((s) => <button key={s} type="button" onClick={() => onSend(s)} className={chipCls}>{s}</button>)}
        </div>
      )}
    </div>
  );
});

export default function AssistantPanel() {
  const open = useAssistant((s) => s.open);
  const messages = useAssistant((s) => s.messages);
  const busy = useAssistant((s) => s.busy);
  const reduced = useReducedMotion();
  const desktop = useMediaQuery("(min-width: 768px)");
  const loc = useLocation();
  const { money, cart, source } = useStore();
  const budget = exampleBudget(source.currency);
  const [text, setText] = useState("");
  const panel = useRef(null);
  const input = useRef(null);
  const scroller = useRef(null);
  const stick = useRef(true);

  const send = useCallback((t) => {
    const content = String(t ?? "").trim();
    if (!content) return;
    stick.current = true;
    sendAssistant(content, buildContext({ pathname: loc.pathname, search: loc.search, productId: getPageProductId(), cart }));
  }, [loc.pathname, loc.search, cart]);

  // a prompt handed over by the search box / product page
  useEffect(() => {
    if (!open) return undefined;
    const p = takePrompt();
    if (p) send(p);
    const t = setTimeout(() => input.current?.focus(), 80);
    return () => clearTimeout(t);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // phones: modal sheet (lock scroll); desktop: side panel the shopper can keep beside the page
  useEffect(() => {
    if (!open || desktop) return undefined;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = prev; };
  }, [open, desktop]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  const onKeyDown = (e) => {
    if (e.key === "Escape") { e.stopPropagation(); closeAssistant(); return; }
    if (e.key !== "Tab" || desktop || !panel.current) return;
    const nodes = [...panel.current.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  const submit = () => { if (busy) return; const t = text; setText(""); send(t); if (input.current) input.current.style.height = ""; };
  const grow = (el) => { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 112)}px`; };
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant" && m.mode);
  const demo = lastAssistant?.mode === "demo";
  const page = useMemo(() => buildContext({ pathname: loc.pathname, search: loc.search, cart }).page, [loc.pathname, loc.search, cart]);
  const chips = useMemo(() => starters(page, money, budget), [page, money, budget]);

  const from = desktop ? { x: "100%" } : { y: "100%" };
  const panelEl = (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[9995] md:pointer-events-none" onKeyDown={onKeyDown}>
          {!desktop && <motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.2 }} onClick={closeAssistant} aria-hidden="true" />}
          <motion.section
            ref={panel}
            role="dialog"
            aria-modal={desktop ? undefined : true}
            aria-label="Shopping assistant"
            className="pointer-events-auto absolute inset-x-0 bottom-0 flex h-[88dvh] flex-col rounded-t-sheet bg-surface font-inter text-ink shadow-float md:inset-x-auto md:inset-y-0 md:right-0 md:h-auto md:w-[440px] md:rounded-none md:border-l md:border-border"
            style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
            initial={reduced ? { opacity: 0 } : from}
            animate={reduced ? { opacity: 1 } : { x: 0, y: 0 }}
            exit={reduced ? { opacity: 0 } : from}
            transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 340, damping: 34 }}
          >
            <header className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-3">
              <span className="grid h-8 w-8 place-items-center rounded-pill bg-ink text-bg" aria-hidden="true"><Sparkle size={16} weight="fill" /></span>
              <div className="min-w-0 flex-1">
                <h2 className="flex items-center gap-2 text-title leading-6">Ask AI {demo && <span className="rounded-pill border border-border px-2 py-0.5 text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted" title="Rule-based answers from the catalogue; no language model is connected">Demo AI</span>}</h2>
              </div>
              {messages.length > 0 && <button type="button" onClick={clearAssistant} aria-label="Clear chat" title="Clear chat" className="grid h-9 w-9 place-items-center rounded-pill text-ink-muted hover:bg-tile hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"><Trash size={18} aria-hidden="true" /></button>}
              <button type="button" onClick={closeAssistant} aria-label="Close assistant" className="grid h-9 w-9 place-items-center rounded-pill text-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"><X size={20} aria-hidden="true" /></button>
            </header>

            <div ref={scroller} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4" role="log" aria-live="polite" aria-relevant="additions text">
              {messages.length === 0 ? (
                <div className="py-2">
                  <p className="text-[20px] font-extrabold leading-7 tracking-[-0.02em]">How can I help you shop?</p>
                  <p className="mt-1 text-body text-ink-muted">Ask for products, compare, check fit or get help with an order. I know which page you're on.</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {chips.map((c) => <button key={c} type="button" onClick={() => send(c)} className={chipCls}>{c}</button>)}
                  </div>
                </div>
              ) : messages.map((m, i) => (
                <Message key={m.id || i} m={m} prev={messages[i - 1]} last={i === messages.length - 1} desktop={desktop} onSend={send} onRetry={send} dismiss={closeAssistant} />
              ))}
            </div>

            <OrderPreview onNavigate={() => { if (!desktop) closeAssistant(); }} />

            <div className="shrink-0 border-t border-border px-4 pb-3 pt-3">
              <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex items-end gap-2 rounded-[18px] border border-border bg-surface p-1.5 pl-4 focus-within:border-ink">
                <textarea
                  ref={input}
                  rows={1}
                  value={text}
                  maxLength={500}
                  aria-label="Message the shopping assistant"
                  placeholder={`Ask: gifts under ${money(budget)} for dad`}
                  onChange={(e) => { setText(e.target.value); grow(e.target); }}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }}
                  className="max-h-28 min-w-0 flex-1 resize-none bg-transparent py-2 text-[16px] leading-6 text-ink outline-none placeholder:text-ink-muted"
                />
                {busy ? (
                  <button type="button" onClick={stopAssistant} aria-label="Stop" title="Stop" className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-ink text-bg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"><Stop size={16} weight="fill" aria-hidden="true" /></button>
                ) : (
                  <button type="submit" disabled={!text.trim()} aria-label="Send" title="Send" className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-ink text-bg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:opacity-35"><ArrowUp size={18} weight="bold" aria-hidden="true" /></button>
                )}
              </form>
              <p className="mt-2 text-center text-xs leading-4 text-ink-muted">AI can make mistakes; check details on the product page. Only your message and the page you're on are shared.</p>
            </div>
          </motion.section>
        </div>
      )}
    </AnimatePresence>
  );
  return createPortal(panelEl, document.body);
}
