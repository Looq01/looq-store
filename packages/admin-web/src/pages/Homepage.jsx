import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import {
  ArrowArcLeft, ArrowDown, ArrowUp, CaretDown, Copy, DotsSixVertical, Image as ImageIcon, Images, Megaphone, Plus, Rows, SquaresFour, Stack, Tag, TextAa, Trash, WarningCircle, ShieldCheck, Package, GridFour,
} from "@phosphor-icons/react";
import { Button, Dialog, IconButton, SkeletonBlock, Switch, toast } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { MAX_SECTIONS, SECTION_TYPES, cleanSections, defaultSections, newSection, normalizeSections, sectionSummary, typeLabel, validateAll } from "../lib/home";
import { mergeConfig } from "../lib/storefront";
import { clone, errMsg, stable, useAsync } from "../lib/util";
import { useAssistantApplier, useAssistantContext } from "../assistant";
import { homepageReducers } from "../assistant/reducers";
import { Card, ErrorState, Notice, PageHeader, Pill } from "../components/common";
import { PreviewLayout } from "../components/LivePreview";
import SectionEditor from "../components/home/SectionEditors";

const ICONS = { hero: Images, banner: ImageIcon, categories: SquaresFour, products: Package, mosaic: GridFour, usp: ShieldCheck, text: TextAa, ad: Megaphone };
const EASE = [0.22, 1, 0.36, 1];

function TypePicker({ open, onClose, onPick, disabled }) {
  return (
    <Dialog open={open} onClose={onClose} size="xl" title="Add a section" description={disabled ? `You've reached the limit of ${MAX_SECTIONS} sections.` : "Pick a building block. You can reorder and restyle it afterwards."}>
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {SECTION_TYPES.map((t) => {
          const Icon = ICONS[t.type] || Stack;
          return (
            <li key={t.type}>
              <button type="button" disabled={disabled} onClick={() => onPick(t.type)}
                className="flex w-full items-start gap-3 rounded-card border border-border bg-surface p-3.5 text-left transition-colors hover:border-ink/40 hover:bg-tile/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:cursor-not-allowed disabled:opacity-50">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-tile bg-tile text-ink"><Icon size={22} aria-hidden="true" /></span>
                <span className="min-w-0"><span className="block text-body font-semibold text-ink">{t.label}</span><span className="block text-caption text-ink-muted">{t.desc}</span></span>
              </button>
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}

function SectionItem({ s, index, count, open, errors, drag, onToggleOpen, onChange, onMove, onDuplicate, onRemove, announce }) {
  const reduced = useReducedMotion();
  const itemRef = useRef(null);
  const Icon = ICONS[s.type] || Stack;
  const [confirm, setConfirm] = useState(false);
  const label = `${typeLabel(s.type)}${s.title ? ` “${s.title}”` : ""}`;

  const onHandleKey = (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const d = e.key === "ArrowUp" ? -1 : 1;
      if (index + d < 0 || index + d >= count) return;
      onMove(d);
      announce(`${label} moved to position ${index + d + 1} of ${count}`);
      requestAnimationFrame(() => itemRef.current?.querySelector("[data-handle]")?.focus());
    }
  };

  const isDragging = drag.dragId === s.id;
  const dropHere = drag.overId === s.id && drag.dragId && drag.dragId !== s.id;

  return (
    <motion.li
      ref={itemRef}
      layout={reduced ? false : "position"}
      initial={reduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: isDragging ? 0.45 : 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, transition: { duration: 0.18 } }}
      transition={{ duration: 0.28, ease: EASE, layout: { type: "spring", stiffness: 500, damping: 42 } }}
      data-section-id={s.id}
      onDragOver={(e) => drag.onOver(e, s.id, itemRef.current)}
      onDrop={(e) => drag.onDrop(e, s.id)}
      className={`relative overflow-hidden rounded-card border bg-surface ${errors.length ? "border-danger/50" : open ? "border-ink/30" : "border-border"} ${s.enabled ? "" : "bg-tile/40"}`}
    >
      {dropHere && <span aria-hidden="true" className={`absolute inset-x-0 z-10 h-0.5 bg-accent ${drag.overPos === "before" ? "top-0" : "bottom-0"}`} />}
      <div
        draggable
        onDragStart={(e) => drag.onStart(e, s.id, itemRef.current)}
        onDragEnd={drag.onEnd}
        className="flex items-center gap-1.5 px-2 py-2 sm:gap-2.5 sm:px-3"
      >
        <button
          type="button"
          data-handle
          aria-label={`Reorder ${label}. Drag, or press the up and down arrow keys. Position ${index + 1} of ${count}.`}
          onKeyDown={onHandleKey}
          className="grid h-9 w-7 shrink-0 cursor-grab place-items-center rounded-tile text-ink-muted outline-none hover:bg-tile hover:text-ink focus-visible:ring-2 focus-visible:ring-ink active:cursor-grabbing"
        >
          <DotsSixVertical size={20} weight="bold" aria-hidden="true" />
        </button>
        <button type="button" aria-expanded={open} onClick={onToggleOpen} className="flex min-w-0 flex-1 items-center gap-3 rounded-tile py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ink">
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-tile ${s.enabled ? "bg-ink text-bg" : "bg-tile text-ink-muted"}`}><Icon size={20} aria-hidden="true" /></span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="truncate text-body font-semibold text-ink">{typeLabel(s.type)}{s.title ? <span className="font-normal text-ink-muted"> · {s.title}</span> : null}</span>
              {!s.enabled && <Pill>Hidden</Pill>}
              {errors.length > 0 && <Pill tone="danger"><WarningCircle size={12} weight="fill" aria-hidden="true" /> {errors.length} to fix</Pill>}
            </span>
            <span className="block truncate text-caption text-ink-muted">{sectionSummary(s)}</span>
          </span>
          <CaretDown size={16} className={`shrink-0 text-ink-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
        <div className="hidden items-center sm:flex">
          <IconButton icon={ArrowUp} label="Move up" size="sm" disabled={index === 0} onClick={() => { onMove(-1); announce(`${label} moved to position ${index} of ${count}`); }} />
          <IconButton icon={ArrowDown} label="Move down" size="sm" disabled={index === count - 1} onClick={() => { onMove(1); announce(`${label} moved to position ${index + 2} of ${count}`); }} />
          <IconButton icon={Copy} label="Duplicate" size="sm" onClick={onDuplicate} />
          {confirm
            ? <span className="flex items-center gap-1"><Button size="sm" variant="danger" onClick={onRemove}>Remove</Button><Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Keep</Button></span>
            : <IconButton icon={Trash} label="Remove" size="sm" onClick={() => setConfirm(true)} />}
        </div>
        <Switch checked={s.enabled} onChange={(enabled) => onChange({ ...s, enabled })} aria-label={`${s.enabled ? "Hide" : "Show"} ${label}`} />
      </div>
      {/* actions row on small screens */}
      <div className="flex items-center gap-1 border-t border-border/70 px-3 py-1.5 sm:hidden">
        <IconButton icon={ArrowUp} label="Move up" size="sm" disabled={index === 0} onClick={() => onMove(-1)} />
        <IconButton icon={ArrowDown} label="Move down" size="sm" disabled={index === count - 1} onClick={() => onMove(1)} />
        <IconButton icon={Copy} label="Duplicate" size="sm" onClick={onDuplicate} />
        <span className="ml-auto">
          {confirm
            ? <span className="flex items-center gap-1"><Button size="sm" variant="danger" onClick={onRemove}>Remove</Button><Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Keep</Button></span>
            : <IconButton icon={Trash} label="Remove" size="sm" onClick={() => setConfirm(true)} />}
        </span>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="editor"
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.28, ease: EASE }}
            className="overflow-hidden"
          >
            <SectionEditor section={s} onChange={onChange} errors={errors} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

export default function Homepage() {
  const { setStorefront } = useAdmin();
  const q = useAsync(() => api.storefront(), []);
  const [cfg, setCfg] = useState(null); // last saved full storefront config
  const [sections, setSections] = useState(null);
  const [baseline, setBaseline] = useState("");
  const [usingDefault, setUsingDefault] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [picker, setPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [okFlag, setOkFlag] = useState(false);
  const [live, setLive] = useState("");
  const [dragState, setDragState] = useState({ dragId: null, overId: null, overPos: "after" });
  const listRef = useRef(null);

  useEffect(() => {
    if (!q.data || cfg) return;
    const m = mergeConfig(q.data);
    const empty = m.home.sections.length === 0;
    const list = normalizeSections(empty ? defaultSections() : m.home.sections);
    setCfg(m); setSections(list); setBaseline(stable(list)); setUsingDefault(empty);
  }, [q.data, cfg]);

  const dirty = !!sections && stable(sections) !== baseline;
  const errors = useMemo(() => (sections ? validateAll(sections) : {}), [sections]);
  const errCount = Object.keys(errors).length;

  useEffect(() => {
    if (!dirty) return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const previewConfig = useMemo(() => (cfg && sections ? { ...cfg, home: { sections: cleanSections(sections) } } : null), [cfg, sections]);
  const previewProps = useMemo(() => ({ config: previewConfig, defaultRoute: "/" }), [previewConfig]);

  const openSection = sections?.find((s) => s.id === openId) || null;
  useAssistantContext(sections ? {
    entityType: "homepage",
    label: openSection ? typeLabel(openSection.type) : undefined,
    entity: openSection ? { openSection: { id: openSection.id, type: openSection.type } } : undefined,
    draft: { sections },
  } : null, 5);
  useAssistantApplier("homepage", sections ? { draft: sections, setDraft: setSections, reducers: homepageReducers } : null, 5);

  const update = useCallback((id, next) => setSections((list) => list.map((s) => (s.id === id ? next : s))), []);
  const moveBy = useCallback((id, d) => setSections((list) => {
    const i = list.findIndex((s) => s.id === id); const n = i + d;
    if (i < 0 || n < 0 || n >= list.length) return list;
    const c = [...list]; [c[i], c[n]] = [c[n], c[i]]; return c;
  }), []);
  const remove = useCallback((id) => { setSections((list) => list.filter((s) => s.id !== id)); setOpenId((o) => (o === id ? null : o)); }, []);
  const duplicate = (id) => {
    if (sections.length >= MAX_SECTIONS) { toast.warning(`You can have at most ${MAX_SECTIONS} sections.`); return; }
    const i = sections.findIndex((x) => x.id === id);
    if (i < 0) return;
    const copy = normalizeSections([{ ...clone(sections[i]), id: `${sections[i].type}-${Math.random().toString(36).slice(2, 8)}` }])[0];
    const c = [...sections];
    c.splice(i + 1, 0, copy);
    setSections(c);
    setOpenId(copy.id);
    setLive(`${typeLabel(copy.type)} section duplicated`);
  };

  const add = (type) => {
    if (sections.length >= MAX_SECTIONS) return;
    const s = newSection(type);
    setSections((list) => [...list, s]);
    setOpenId(s.id); setPicker(false);
    setLive(`${typeLabel(type)} section added`);
    requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(`[data-section-id="${s.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" })));
  };

  /* native HTML5 drag and drop */
  const drag = useMemo(() => ({
    ...dragState,
    onStart: (e, id, el) => {
      e.dataTransfer.effectAllowed = "move";
      try { e.dataTransfer.setData("text/plain", id); if (el) e.dataTransfer.setDragImage(el, 24, 24); } catch { /* old browsers */ }
      setDragState({ dragId: id, overId: null, overPos: "after" });
    },
    onOver: (e, id, el) => {
      if (!dragState.dragId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      const r = el.getBoundingClientRect();
      const pos = e.clientY < r.top + r.height / 2 ? "before" : "after";
      setDragState((d) => (d.overId === id && d.overPos === pos ? d : { ...d, overId: id, overPos: pos }));
    },
    onDrop: (e, id) => {
      e.preventDefault();
      const { dragId, overPos } = dragState;
      setDragState({ dragId: null, overId: null, overPos: "after" });
      if (!dragId || dragId === id) return;
      const from = sections.findIndex((s) => s.id === dragId);
      if (from < 0) return;
      const item = sections[from];
      const rest = sections.filter((s) => s.id !== dragId);
      let to = rest.findIndex((s) => s.id === id);
      if (to < 0) return;
      if (overPos === "after") to += 1;
      rest.splice(to, 0, item);
      setSections(rest);
      setLive(`${typeLabel(item.type)} moved to position ${to + 1} of ${rest.length}`);
    },
    onEnd: () => setDragState({ dragId: null, overId: null, overPos: "after" }),
  }), [dragState, sections]);

  const save = async () => {
    if (errCount) {
      const first = Object.keys(errors)[0];
      setOpenId(first);
      toast.error(`Fix ${errCount} section${errCount === 1 ? "" : "s"} first — they're marked in the list.`);
      requestAnimationFrame(() => document.querySelector(`[data-section-id="${first}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
      return;
    }
    setSaving(true);
    try {
      const clean = cleanSections(sections);
      const res = await api.saveStorefront({ home: { sections: clean } });
      const m = mergeConfig(res && res.storeName !== undefined ? res : { ...cfg, home: { sections: clean } });
      const list = normalizeSections(m.home.sections.length ? m.home.sections : clean);
      setCfg(m); setStorefront(m); setSections(list); setBaseline(stable(list)); setUsingDefault(false); setOkFlag(true);
      toast.success("Homepage saved — live on your storefront");
    } catch (e) {
      toast.error(errMsg(e));
    } finally { setSaving(false); }
  };

  const reset = () => { setSections(normalizeSections(defaultSections())); setOpenId(null); toast.info("Default layout restored — save to apply it."); };
  const discard = () => { setSections(JSON.parse(baseline)); setOpenId(null); };

  if (q.error && !sections) return (<><PageHeader title="Homepage" /><Card><ErrorState error={q.error} onRetry={q.reload} title="Couldn't load your homepage" /></Card></>);
  if (!sections) return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-3">
      <SkeletonBlock className="h-9 w-56" rounded="rounded-pill" />
      {[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-[72px] w-full" rounded="rounded-card" />)}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Homepage"
        description="Build your homepage from sections. Drag to reorder, switch sections on or off, and see it on your real storefront as you go."
        actions={
          <>
            <Button variant="secondary" icon={ArrowArcLeft} onClick={reset}>Reset to default</Button>
            <Button icon={Plus} disabled={sections.length >= MAX_SECTIONS} disabledReason={`Limit of ${MAX_SECTIONS} sections reached`} onClick={() => setPicker(true)}>Add section</Button>
          </>
        }
      />

      <div className="sticky top-16 z-20 -mx-4 mb-5 border-b border-border bg-surface/90 px-4 py-2.5 backdrop-blur lg:-mx-8 lg:px-8">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-label text-ink-muted" aria-live="polite">
            <span className={`h-2 w-2 rounded-full ${errCount ? "bg-danger" : dirty ? "bg-warning" : "bg-success"}`} aria-hidden="true" />
            {errCount ? `${errCount} section${errCount === 1 ? "" : "s"} need attention` : dirty ? "Unsaved changes" : "All changes saved"}
            <span className="hidden text-caption sm:inline">· {sections.length}/{MAX_SECTIONS} sections</span>
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" disabled={!dirty || saving} onClick={discard}>Discard</Button>
            <Button loading={saving} success={okFlag} onSuccessDone={() => setOkFlag(false)} disabled={!dirty} onClick={save}>Save homepage</Button>
          </div>
        </div>
      </div>

      <PreviewLayout previewProps={previewProps}>
        <div className="flex flex-col gap-3">
          {usingDefault && !dirty && (
            <Notice tone="info" title="Showing the default layout">Your storefront is using the built-in homepage. Change anything and save to make it yours.</Notice>
          )}
          <p className="sr-only" aria-live="polite">{live}</p>

          {sections.length === 0 ? (
            <Card bodyClassName="p-0">
              <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-card bg-tile text-ink-muted"><Rows size={28} aria-hidden="true" /></span>
                <h3 className="text-title text-ink">Your homepage is empty</h3>
                <p className="max-w-sm text-body text-ink-muted">Add a hero, some product rails and a banner — or restore the default layout.</p>
                <div className="flex gap-2"><Button icon={Plus} onClick={() => setPicker(true)}>Add section</Button><Button variant="secondary" onClick={reset}>Use default</Button></div>
              </div>
            </Card>
          ) : (
            <LayoutGroup>
              <ul ref={listRef} className="flex flex-col gap-2.5" aria-label="Homepage sections">
                <AnimatePresence initial={false}>
                  {sections.map((s, i) => (
                    <SectionItem
                      key={s.id}
                      s={s}
                      index={i}
                      count={sections.length}
                      open={openId === s.id}
                      errors={errors[s.id] || []}
                      drag={drag}
                      announce={setLive}
                      onToggleOpen={() => setOpenId((o) => (o === s.id ? null : s.id))}
                      onChange={(next) => update(s.id, next)}
                      onMove={(d) => moveBy(s.id, d)}
                      onDuplicate={() => duplicate(s.id)}
                      onRemove={() => remove(s.id)}
                    />
                  ))}
                </AnimatePresence>
              </ul>
            </LayoutGroup>
          )}

          {sections.length > 0 && (
            <Button variant="secondary" icon={Plus} className="self-start" disabled={sections.length >= MAX_SECTIONS} onClick={() => setPicker(true)}>Add section</Button>
          )}
          <p className="mt-2 flex items-center gap-1.5 text-caption text-ink-muted"><Tag size={14} aria-hidden="true" /> Branding, footer and the accent colour live on the Storefront page.</p>
        </div>
      </PreviewLayout>

      <TypePicker open={picker} onClose={() => setPicker(false)} onPick={add} disabled={sections.length >= MAX_SECTIONS} />
    </>
  );
}
