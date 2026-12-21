import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, Plus, Trash, X } from "@phosphor-icons/react";
import { Button, Textarea } from "@looq-store/shared/ui";
import { MAX_CELLS, MAX_SLIDES, MAX_USP, PLACEMENT_OPTIONS, PRODUCT_SOURCES, USP_ICONS, blankMedia, blankSlide } from "../../lib/home";
import { Labeled, MiniInput, MiniSelect, Notice } from "../common";
import { MediaField, NumberField, SegField, Slider, StyleControls, SuggestInput } from "./fields";

const Group = ({ title, children, action }) => (
  <fieldset className="flex min-w-0 flex-col gap-3">
    <legend className="mb-0.5 flex w-full items-center justify-between gap-2 text-caption font-semibold uppercase tracking-wide text-ink-muted">
      <span>{title}</span>{action}
    </legend>
    {children}
  </fieldset>
);

/** Small card around a repeatable row with reorder + remove. */
function Row({ index, count, title, onMove, onRemove, children }) {
  return (
    <div className="rounded-card border border-border bg-surface p-3">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="text-label font-semibold text-ink">{title} {index + 1}</span>
        <div className="flex items-center">
          <Button size="sm" variant="ghost" icon={ArrowUp} aria-label={`Move ${title.toLowerCase()} ${index + 1} up`} disabled={index === 0} onClick={() => onMove(-1)} />
          <Button size="sm" variant="ghost" icon={ArrowDown} aria-label={`Move ${title.toLowerCase()} ${index + 1} down`} disabled={index === count - 1} onClick={() => onMove(1)} />
          <Button size="sm" variant="ghost" icon={Trash} aria-label={`Remove ${title.toLowerCase()} ${index + 1}`} onClick={onRemove} />
        </div>
      </div>
      {children}
    </div>
  );
}
const move = (list, i, d) => { const n = i + d; if (n < 0 || n >= list.length) return list; const c = [...list]; [c[i], c[n]] = [c[n], c[i]]; return c; };

/* ------------------------------------------------------------------ hero */
function HeroForm({ p, set }) {
  const slides = p.slides || [];
  const upd = (i, patch) => set({ slides: slides.map((s, n) => (n === i ? { ...s, ...patch } : s)) });
  return (
    <>
      <Group title="Layout">
        <div className="grid gap-3 sm:grid-cols-2">
          <SegField label="Layout" value={p.layout || "single"} onChange={(layout) => set({ layout })} options={[{ value: "single", label: "Single" }, { value: "split", label: "Split" }, { value: "carousel", label: "Carousel" }]} />
          <SegField label="Height" value={p.height || "md"} onChange={(height) => set({ height })} options={[{ value: "sm", label: "S" }, { value: "md", label: "M" }, { value: "lg", label: "L" }, { value: "screen", label: "Full screen" }]} />
          <SegField label="Text alignment" value={p.align || "left"} onChange={(align) => set({ align })} options={[{ value: "left", label: "Left" }, { value: "center", label: "Centre" }, { value: "right", label: "Right" }]} />
          <Slider label="Dark overlay" value={p.overlay ?? 25} onChange={(overlay) => set({ overlay })} min={0} max={80} />
        </div>
        {p.layout === "carousel" && (
          <NumberField label="Autoplay every (ms, 0 = off)" value={p.autoplayMs ?? 5000} onChange={(autoplayMs) => set({ autoplayMs: autoplayMs ?? 0 })} min={0} max={30000} step={500} hint="Between 2000 and 30000, or 0 to turn autoplay off." className="max-w-[16rem]" />
        )}
      </Group>
      <Group title={`Slides (${slides.length}/${MAX_SLIDES})`}>
        {slides.length === 0 && <Notice tone="info">With no slides the storefront falls back to the hero set on the Storefront page.</Notice>}
        {slides.map((s, i) => (
          <Row key={i} index={i} count={slides.length} title="Slide" onMove={(d) => set({ slides: move(slides, i, d) })} onRemove={() => set({ slides: slides.filter((_, n) => n !== i) })}>
            <div className="flex flex-col gap-3">
              <MediaField label="Background" value={s.media} onChange={(media) => upd(i, { media })} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Labeled label="Eyebrow">{(id) => <MiniInput id={id} value={s.eyebrow || ""} maxLength={40} onChange={(e) => upd(i, { eyebrow: e.target.value })} />}</Labeled>
                <Labeled label="Button text">{(id) => <MiniInput id={id} value={s.cta || ""} maxLength={30} onChange={(e) => upd(i, { cta: e.target.value })} />}</Labeled>
                <Labeled label="Headline" className="sm:col-span-2">{(id) => <MiniInput id={id} value={s.title || ""} maxLength={90} onChange={(e) => upd(i, { title: e.target.value })} />}</Labeled>
                <Labeled label="Sub-headline" className="sm:col-span-2">{(id) => <MiniInput id={id} value={s.subtitle || ""} maxLength={200} onChange={(e) => upd(i, { subtitle: e.target.value })} />}</Labeled>
                <Labeled label="Link" hint="/c/electronics or https://…" className="sm:col-span-2">{(id) => <MiniInput id={id} value={s.href || ""} onChange={(e) => upd(i, { href: e.target.value.trim() })} />}</Labeled>
              </div>
            </div>
          </Row>
        ))}
        {slides.length < MAX_SLIDES && <Button size="sm" variant="secondary" icon={Plus} className="self-start" onClick={() => set({ slides: [...slides, blankSlide()] })}>Add slide</Button>}
      </Group>
    </>
  );
}

/* ---------------------------------------------------------------- banner */
function BannerForm({ p, set }) {
  return (
    <>
      <MediaField label="Banner media" value={p.media} onChange={(media) => set({ media })} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Labeled label="Link" hint="/c/sale or https://…">{(id) => <MiniInput id={id} value={p.href || ""} onChange={(e) => set({ href: e.target.value.trim() })} />}</Labeled>
        <Labeled label="Button text (optional)">{(id) => <MiniInput id={id} value={p.cta || ""} maxLength={30} onChange={(e) => set({ cta: e.target.value })} />}</Labeled>
        <SegField label="Height" value={p.height || "md"} onChange={(height) => set({ height })} options={[{ value: "sm", label: "S" }, { value: "md", label: "M" }, { value: "lg", label: "L" }]} />
      </div>
    </>
  );
}

/* ------------------------------------------------------------ categories */
function CategoriesForm({ p, set }) {
  const [draft, setDraft] = useState("");
  const handles = p.handles || [];
  const add = () => {
    const h = draft.trim().replace(/^\/+|\/+$/g, "");
    if (!h || handles.includes(h)) { setDraft(""); return; }
    set({ handles: [...handles, h] });
    setDraft("");
  };
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <SegField label="Look" value={p.variant || "round"} onChange={(variant) => set({ variant })} options={[{ value: "round", label: "Round" }, { value: "tile", label: "Tiles" }, { value: "chips", label: "Chips" }]} />
        <SegField label="Which categories" value={p.source || "top"} onChange={(source) => set({ source })} options={[{ value: "top", label: "Top-level" }, { value: "manual", label: "Pick manually" }]} />
        <NumberField label="Show at most" value={p.limit ?? 12} onChange={(limit) => set({ limit })} min={1} max={48} className="max-w-[10rem]" />
      </div>
      {p.source === "manual" && (
        <Group title="Category handles">
          <div className="flex flex-wrap gap-1.5">
            {handles.length === 0 && <p className="text-body text-ink-muted">No categories picked yet.</p>}
            {handles.map((h) => (
              <span key={h} className="inline-flex items-center gap-1 rounded-pill bg-tile py-1 pl-3 pr-1.5 text-label text-ink">
                {h}
                <button type="button" aria-label={`Remove ${h}`} onClick={() => set({ handles: handles.filter((x) => x !== h) })} className="grid h-5 w-5 place-items-center rounded-full text-ink-muted hover:bg-border hover:text-ink"><X size={12} /></button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <div className="min-w-0 flex-1"><SuggestInput kind="category" aria-label="Category handle" placeholder="electronics/phones — start typing to search" value={draft} onChange={setDraft} onEnter={add} /></div>
            <Button size="sm" variant="secondary" icon={Plus} onClick={add} disabled={!draft.trim()}>Add</Button>
          </div>
          <p className="text-caption text-ink-muted">A handle is the slash path of the category, e.g. <code>electronics/phones/android</code>. Suggestions come from your live catalogue.</p>
        </Group>
      )}
    </>
  );
}

/* -------------------------------------------------------------- products */
function ProductsForm({ p, set }) {
  const needs = ["category", "collection", "ids"].includes(p.source);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Labeled label="What to show">{(id) => <MiniSelect id={id} value={p.source || "new"} onChange={(source) => set({ source, value: "" })} options={PRODUCT_SOURCES} />}</Labeled>
        {needs && (
          <Labeled label={p.source === "category" ? "Category handle" : p.source === "collection" ? "Collection handle" : "Product ids or handles"} hint={p.source === "ids" ? "Comma separated, in the order you want them." : undefined}>
            {(id) => p.source === "ids"
              ? <MiniInput id={id} value={p.value || ""} placeholder="p1, p2, my-product-handle" onChange={(e) => set({ value: e.target.value })} />
              : <SuggestInput id={id} kind={p.source} value={p.value || ""} onChange={(value) => set({ value })} placeholder={p.source === "category" ? "electronics/phones" : "summer-sale"} />}
          </Labeled>
        )}
        <SegField label="Layout" value={p.layout || "rail"} onChange={(layout) => set({ layout })} options={[{ value: "rail", label: "Scrolling rail" }, { value: "grid", label: "Grid" }]} />
        <NumberField label="Show at most" value={p.limit ?? 12} onChange={(limit) => set({ limit })} min={1} max={48} className="max-w-[10rem]" />
        <Labeled label="“View all” link" hint="Optional, e.g. /shop or /c/electronics" className="sm:col-span-2">{(id) => <MiniInput id={id} value={p.viewAllHref || ""} onChange={(e) => set({ viewAllHref: e.target.value.trim() })} />}</Labeled>
      </div>
      {p.source === "sponsored" && <Notice tone="info">Shows products you flagged as Sponsored on the Products page, labelled “Ad”.</Notice>}
    </>
  );
}

/* ---------------------------------------------------------------- mosaic */
function MosaicForm({ p, set }) {
  const cells = p.cells || [];
  const upd = (i, patch) => set({ cells: cells.map((c, n) => (n === i ? { ...c, ...patch } : c)) });
  return (
    <>
      <SegField label="Columns" value={String(p.columns || 3)} onChange={(v) => set({ columns: Number(v) })} options={[{ value: "2", label: "2" }, { value: "3", label: "3" }, { value: "4", label: "4" }]} />
      <Group title={`Tiles (${cells.length}/${MAX_CELLS})`}>
        {cells.map((c, i) => (
          <Row key={i} index={i} count={cells.length} title="Tile" onMove={(d) => set({ cells: move(cells, i, d) })} onRemove={() => set({ cells: cells.filter((_, n) => n !== i) })}>
            <div className="flex flex-col gap-3">
              <MediaField label="Tile media" value={c.media} onChange={(media) => upd(i, { media })} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Labeled label="Title">{(id) => <MiniInput id={id} value={c.title || ""} maxLength={60} onChange={(e) => upd(i, { title: e.target.value })} />}</Labeled>
                <Labeled label="Link">{(id) => <MiniInput id={id} value={c.href || ""} placeholder="/c/…" onChange={(e) => upd(i, { href: e.target.value.trim() })} />}</Labeled>
                <SegField label="Width" value={String(c.span || 1)} onChange={(v) => upd(i, { span: Number(v) })} options={[{ value: "1", label: "1 column" }, { value: "2", label: "2 columns" }]} />
              </div>
            </div>
          </Row>
        ))}
        {cells.length < MAX_CELLS && <Button size="sm" variant="secondary" icon={Plus} className="self-start" onClick={() => set({ cells: [...cells, { media: blankMedia(), title: "", href: "", span: 1 }] })}>Add tile</Button>}
      </Group>
    </>
  );
}

/* ------------------------------------------------------------------- usp */
function UspForm({ p, set }) {
  const items = p.items || [];
  const upd = (i, patch) => set({ items: items.map((x, n) => (n === i ? { ...x, ...patch } : x)) });
  return (
    <Group title={`Highlights (${items.length}/${MAX_USP})`}>
      {items.map((it, i) => (
        <Row key={i} index={i} count={items.length} title="Highlight" onMove={(d) => set({ items: move(items, i, d) })} onRemove={() => set({ items: items.filter((_, n) => n !== i) })}>
          <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
            <Labeled label="Icon">{(id) => <MiniSelect id={id} value={it.icon || "truck"} onChange={(icon) => upd(i, { icon })} options={USP_ICONS} />}</Labeled>
            <Labeled label="Title">{(id) => <MiniInput id={id} value={it.title || ""} maxLength={40} onChange={(e) => upd(i, { title: e.target.value })} />}</Labeled>
            <Labeled label="Text" className="sm:col-span-2">{(id) => <MiniInput id={id} value={it.text || ""} maxLength={100} onChange={(e) => upd(i, { text: e.target.value })} />}</Labeled>
          </div>
        </Row>
      ))}
      {items.length < MAX_USP && <Button size="sm" variant="secondary" icon={Plus} className="self-start" onClick={() => set({ items: [...items, { icon: "tag", title: "", text: "" }] })}>Add highlight</Button>}
    </Group>
  );
}

/* ------------------------------------------------------------ text / ad */
function TextForm({ p, set }) {
  return (
    <>
      <Textarea label="Text" rows={4} maxLength={2000} value={p.body || ""} onChange={(e) => set({ body: e.target.value })} />
      <SegField label="Alignment" value={p.align || "left"} onChange={(align) => set({ align })} options={[{ value: "left", label: "Left" }, { value: "center", label: "Centre" }]} />
    </>
  );
}

function AdForm({ p, set }) {
  return (
    <>
      <Labeled label="Placement">{(id) => <MiniSelect id={id} value={p.placement || "home.betweenRails"} onChange={(placement) => set({ placement })} options={PLACEMENT_OPTIONS} />}</Labeled>
      <Notice tone="info">Provider, sizes and creatives for this placement are managed on the <Link to="/ads" className="font-semibold underline">Ads page</Link>. If the placement is switched off there, nothing is shown.</Notice>
    </>
  );
}

const FORMS = { hero: HeroForm, banner: BannerForm, categories: CategoriesForm, products: ProductsForm, mosaic: MosaicForm, usp: UspForm, text: TextForm, ad: AdForm };

/** Full inline editor for one section. `section` is the draft; `onChange(nextSection)`. */
export default function SectionEditor({ section, onChange, errors = [] }) {
  const Form = FORMS[section.type];
  const setProps = (patch) => onChange({ ...section, props: { ...section.props, ...patch } });
  return (
    <div className="flex flex-col gap-5 border-t border-border bg-tile/30 p-4">
      {errors.length > 0 && (
        <Notice tone="error" title={`Fix ${errors.length} thing${errors.length === 1 ? "" : "s"} before saving`}>
          <ul className="list-disc pl-4">{errors.map((m) => <li key={m}>{m}</li>)}</ul>
        </Notice>
      )}
      {(
        <Group title="Heading (optional)">
          <div className="grid gap-3 sm:grid-cols-2">
            <Labeled label="Title">{(id) => <MiniInput id={id} value={section.title || ""} maxLength={80} placeholder="e.g. New arrivals" onChange={(e) => onChange({ ...section, title: e.target.value })} />}</Labeled>
            <Labeled label="Subtitle">{(id) => <MiniInput id={id} value={section.subtitle || ""} maxLength={160} onChange={(e) => onChange({ ...section, subtitle: e.target.value })} />}</Labeled>
          </div>
        </Group>
      )}
      <div className="flex flex-col gap-4">{Form ? <Form p={section.props || {}} set={setProps} /> : null}</div>
      <Group title="Style">
        <StyleControls style={section.style} onChange={(style) => onChange({ ...section, style })} />
      </Group>
    </div>
  );
}
