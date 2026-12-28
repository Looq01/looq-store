import { useEffect, useId, useRef, useState } from "react";
import { UploadSimple, X } from "@phosphor-icons/react";
import { Button, toast } from "@looq-store/shared/ui";
import { api } from "../../lib/api";
import { MAX_IMAGE_INPUT_BYTES, MAX_MEDIA_BYTES, contrastRatio, errMsg, fitImageDataUrl, isCssColor, isMediaUrl, toHex6, useDebounced } from "../../lib/util";
import { Labeled, MiniInput, Notice, Segmented, Thumb } from "../common";

/** Colour input + hex field + clear. Empty value = "use the storefront default". */
export function ColorField({ label, value, onChange, placeholder = "default" }) {
  const bad = !isCssColor(value);
  return (
    <Labeled label={label} error={bad ? "Use a hex like #1a1a1a or rgb(26,26,26)" : undefined}>
      {(id) => (
        <div className="flex items-center gap-1.5">
          <input
            type="color"
            aria-label={`${label} picker`}
            value={toHex6(value, "#ffffff")}
            onChange={(e) => onChange(e.target.value)}
            className="h-9 w-10 shrink-0 cursor-pointer rounded-tile border border-border bg-surface p-0.5"
          />
          <MiniInput id={id} value={value || ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value.trim())} className={bad ? "border-danger" : ""} maxLength={30} spellCheck={false} />
          <Button size="sm" variant="ghost" aria-label={`Clear ${label}`} icon={X} disabled={!value} onClick={() => onChange("")} />
        </div>
      )}
    </Labeled>
  );
}

export function NumberField({ label, value, onChange, min = 0, max = 100, step = 1, hint, className = "" }) {
  return (
    <Labeled label={label} hint={hint} className={className}>
      {(id) => (
        <MiniInput id={id} type="number" inputMode="numeric" min={min} max={max} step={step} value={value ?? ""}
          onChange={(e) => { const v = e.target.value; onChange(v === "" ? undefined : Math.max(min, Math.min(max, Number(v)))); }} />
      )}
    </Labeled>
  );
}

export function Slider({ label, value, onChange, min = 0, max = 80, unit = "%" }) {
  return (
    <Labeled label={`${label}: ${value ?? 0}${unit}`}>
      {(id) => <input id={id} type="range" min={min} max={max} value={value ?? 0} onChange={(e) => onChange(Number(e.target.value))} className="h-9 w-full cursor-pointer accent-[var(--ls-ink)]" />}
    </Labeled>
  );
}

export function SegField({ label, value, onChange, options }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-caption font-medium text-ink">{label}</span>
      <div className="overflow-x-auto"><Segmented label={label} value={value} onChange={onChange} options={options} /></div>
    </div>
  );
}

/** Image / video reference: kind, URL, poster (video) and a small-file upload (images, shrunk to <=150 KB, stored inline). */
export function MediaField({ value, onChange, label = "Media", allowVideo = true, showAlt = true }) {
  const m = value || { kind: "image", url: "" };
  const ref = useRef(null);
  const posterRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const set = (patch) => onChange({ ...m, ...patch });
  const url = m.url || "";
  const bad = url && !isMediaUrl(url);
  const isData = url.startsWith("data:");

  const upload = (field) => async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!/^image\//.test(f.type)) { toast.error("Please choose an image file."); return; }
    if (f.size > MAX_IMAGE_INPUT_BYTES) { toast.error(`That image is ${Math.round(f.size / 1048576)} MB — too big to shrink here. Use a smaller one, or paste a hosted URL instead.`); return; }
    setBusy(true);
    try { set({ [field]: await fitImageDataUrl(f, { maxChars: MAX_MEDIA_BYTES, keep: ["image/png", "image/jpeg", "image/webp"] }) }); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <div className="flex flex-col gap-2.5 rounded-tile border border-border/80 bg-tile/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-caption font-semibold uppercase tracking-wide text-ink-muted">{label}</span>
        {allowVideo && <Segmented label={`${label} type`} value={m.kind || "image"} onChange={(kind) => set({ kind })} options={[{ value: "image", label: "Image" }, { value: "video", label: "Video" }]} />}
      </div>
      <div className="flex items-start gap-2.5">
        <Thumb src={m.kind === "video" ? m.poster : url} size="h-14 w-14" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Labeled label={m.kind === "video" ? "Video URL (mp4 / webm)" : "Image URL"} error={bad ? "Must start with http:// or https://" : undefined}>
            {(id) => isData
              ? <div className="flex h-9 items-center justify-between gap-2 rounded-tile border border-border bg-surface px-2.5 text-[14px]"><span className="truncate">Uploaded image ({Math.round(url.length * 0.75 / 1024)} KB)</span><button type="button" aria-label="Remove uploaded image" onClick={() => set({ url: "" })} className="text-ink-muted hover:text-ink"><X size={14} /></button></div>
              : <MiniInput id={id} type="url" inputMode="url" placeholder="https://…" value={url} onChange={(e) => set({ url: e.target.value.trim() })} className={bad ? "border-danger" : ""} />}
          </Labeled>
          {m.kind === "video" && (
            <Labeled label="Poster image (shown while the video loads)" error={m.poster && !isMediaUrl(m.poster) ? "Must start with http:// or https://" : undefined}>
              {(id) => (
                <div className="flex gap-1.5">
                  <MiniInput id={id} type="url" inputMode="url" placeholder="https://…/poster.jpg" value={m.poster || ""} onChange={(e) => set({ poster: e.target.value.trim() })} />
                  <Button size="sm" variant="secondary" aria-label="Upload poster" icon={UploadSimple} loading={busy} onClick={() => posterRef.current?.click()} />
                  <input ref={posterRef} type="file" accept="image/*" className="hidden" onChange={upload("poster")} />
                </div>
              )}
            </Labeled>
          )}
          {showAlt && <Labeled label="Alt text">{(id) => <MiniInput id={id} placeholder="Describe the image" value={m.alt || ""} onChange={(e) => set({ alt: e.target.value })} maxLength={120} />}</Labeled>}
          {m.kind !== "video" && (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" icon={UploadSimple} loading={busy} onClick={() => ref.current?.click()}>Upload a file</Button>
              <span className="text-caption text-ink-muted">Resized to fit 150 KB, stored inside the page. Hosted URLs are faster.</span>
              <input ref={ref} type="file" accept="image/*" className="hidden" onChange={upload("url")} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Text input with suggestions from the public catalogue API (best effort; works offline too). */
export function SuggestInput({ kind, value, onChange, onEnter, placeholder, "aria-label": ariaLabel, id }) {
  const listId = useId();
  const [opts, setOpts] = useState([]);
  const dq = useDebounced(value, 250);
  useEffect(() => {
    const ctl = new AbortController();
    const run = async () => {
      try {
        if (kind === "collection") {
          const r = await api.collections(ctl.signal);
          setOpts((r.items || []).map((c) => ({ value: c.handle, label: `${c.name} (${c.count})` })));
        } else {
          const r = dq ? await api.categorySearch(dq, ctl.signal) : await api.categoriesTop(ctl.signal);
          setOpts((r.items || []).map((c) => ({ value: c.handle, label: c.path ? c.path.join(" › ") : c.name })));
        }
      } catch { /* optional */ }
    };
    run();
    return () => ctl.abort();
  }, [kind, dq]);
  return (
    <>
      <MiniInput id={id} aria-label={ariaLabel} list={listId} value={value} placeholder={placeholder} autoComplete="off" spellCheck={false}
        onChange={(e) => onChange(e.target.value.trim())}
        onKeyDown={onEnter ? (e) => { if (e.key === "Enter") { e.preventDefault(); onEnter(); } } : undefined} />
      <datalist id={listId}>{opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</datalist>
    </>
  );
}

const PAD = [{ value: "none", label: "None" }, { value: "sm", label: "S" }, { value: "md", label: "M" }, { value: "lg", label: "L" }];
const WIDTH = [{ value: "contained", label: "Contained" }, { value: "full", label: "Full width" }];
const ANIMATIONS = [{ value: "none", label: "None" }, { value: "fade", label: "Fade in" }, { value: "slide-up", label: "Slide up" }, { value: "zoom", label: "Zoom" }];
const RADIUS = [{ value: "none", label: "Square" }, { value: "tile", label: "Soft" }, { value: "card", label: "Round" }];

/** Style controls shared by every section type. */
export function StyleControls({ style, onChange }) {
  const st = style || {};
  const set = (patch) => onChange({ ...st, ...patch });
  const ratio = (st.bg || st.fg) ? contrastRatio(st.fg || "#111111", st.bg || "#ffffff") : null;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <ColorField label="Background colour" value={st.bg} onChange={(bg) => set({ bg })} />
        <ColorField label="Text colour" value={st.fg} onChange={(fg) => set({ fg })} />
      </div>
      {ratio !== null && ratio < 4.5 && (
        <Notice tone="warning" title="Low contrast">
          Text on this background has a contrast of {ratio.toFixed(1)}:1 (4.5:1 is recommended), so it may be hard to read.
        </Notice>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <SegField label="Vertical spacing" value={st.padY || "md"} onChange={(padY) => set({ padY })} options={PAD} />
        <SegField label="Width" value={st.width || "contained"} onChange={(width) => set({ width })} options={WIDTH} />
        <SegField label="Corners" value={st.radius || "tile"} onChange={(radius) => set({ radius })} options={RADIUS} />
      </div>
      <SegField label="Entrance animation (when scrolled into view)" value={st.animation || "none"} onChange={(animation) => set({ animation: animation === "none" ? "" : animation })} options={ANIMATIONS} />
    </div>
  );
}
