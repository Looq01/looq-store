import { useRef, useState } from "react";
import { Plus, Trash, UploadSimple, X } from "@phosphor-icons/react";
import { Button, Input, Switch, toast } from "@looq-store/shared/ui";
import { DENSITIES, SOCIALS } from "../lib/storefront";
import { MAX_IMAGE_INPUT_BYTES, MAX_LOGO_CHARS, errMsg, fitImageDataUrl, isHttpsUrl } from "../lib/util";
import { MiniInput, Segmented, Thumb } from "./common";

export function LogoField({ value, onChange, label = "Logo", alt = "Logo preview", children }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const isData = (value || "").startsWith("data:");

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!/^image\//.test(f.type)) { toast.error("Please choose an image file (PNG or SVG)."); return; }
    if (f.size > MAX_IMAGE_INPUT_BYTES) { toast.error(`That image is ${Math.round(f.size / 1048576)} MB — too big. Use a smaller PNG or SVG, or paste a link instead.`); return; }
    setBusy(true);
    try { onChange(await fitImageDataUrl(f, { maxChars: MAX_LOGO_CHARS, keep: ["image/png", "image/svg+xml"], mimes: ["image/png"], maxDim: 512 })); }
    catch (err) { toast.error(errMsg(err)); }
    finally { setBusy(false); }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        {children || <Thumb src={value} alt={alt} size="h-16 w-16" className="bg-tile" />}
        <div className="min-w-0 flex-1">
          {isData ? (
            <div className="flex h-12 items-center justify-between gap-2 rounded-tile border border-border bg-tile px-4">
              <span className="truncate text-body text-ink">Uploaded image ({Math.round(value.length * 0.75 / 1024)} KB)</span>
              <Button size="sm" variant="ghost" icon={X} onClick={() => onChange("")}>Remove</Button>
            </div>
          ) : (
            <Input label={label} hint="Upload a file below, or paste an https:// link to an image." error={value && !isHttpsUrl(value) ? "The link must start with https://" : undefined} type="url" inputMode="url" placeholder="https://…/image.png" value={value || ""} onChange={(e) => onChange(e.target.value.trim())} />
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="secondary" icon={UploadSimple} loading={busy} onClick={() => ref.current?.click()}>Upload a file</Button>
        <span className="text-caption text-ink-muted">PNG or SVG · max about 45 KB (PNGs are shrunk for you)</span>
        <input ref={ref} type="file" accept="image/png,image/svg+xml" className="hidden" onChange={onFile} />
      </div>
    </div>
  );
}

/** The tiny picture in the browser tab ("favicon"), shown on a mock tab so owners see exactly where it goes. */
export function TabIconField({ value, onChange, storeName, logoUrl, accent }) {
  const shown = value || logoUrl;
  const initial = (storeName || "S").trim().charAt(0).toUpperCase();
  const tab = (
    <div aria-hidden="true" className="w-56 shrink-0 overflow-hidden rounded-tile border border-border bg-tile">
      <div className="flex items-end gap-1 px-2 pt-2">
        <div className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-t-[10px] bg-surface px-2.5 shadow-sm">
          {shown
            ? <img src={shown} alt="" className="h-4 w-4 shrink-0 rounded-[3px] object-cover" />
            : <span className="grid h-4 w-4 shrink-0 place-items-center rounded-[3px] text-[10px] font-bold text-white" style={{ background: accent || "#111" }}>{initial}</span>}
          <span className="truncate text-[12px] text-ink">{storeName || "Your store"}</span>
          <X size={10} className="ml-auto shrink-0 text-ink-muted" />
        </div>
        <span className="pb-2 text-ink-muted"><Plus size={12} /></span>
      </div>
      <div className="h-6 bg-surface" />
    </div>
  );
  return (
    <div className="flex flex-col gap-2">
      <div>
        <p className="text-label text-ink">Browser tab icon</p>
        <p className="text-caption text-ink-muted">The tiny picture next to your store name in a browser tab, and on a phone home screen if someone saves your store. Use a square image. Skip it and we use your logo{logoUrl ? "" : ", or the first letter of your store name"}.</p>
      </div>
      {tab}
      <LogoField value={value} onChange={onChange} label="Tab icon" alt="Tab icon preview" />
    </div>
  );
}

export function ContactFields({ contact, onChange }) {
  const set = (k) => (e) => onChange({ ...contact, [k]: e.target.value });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Input label="Contact email" type="email" inputMode="email" value={contact.email} onChange={set("email")} placeholder="hello@yourstore.com" />
      <Input label="Phone" type="tel" inputMode="tel" value={contact.phone} onChange={set("phone")} placeholder="+91 98765 43210" />
      <Input label="Address" value={contact.address} onChange={set("address")} placeholder="12 MG Road, Bengaluru" className="sm:col-span-2" />
      <Input label="Opening hours" value={contact.hours} onChange={set("hours")} placeholder="Mon–Sat, 10am–7pm" className="sm:col-span-2" />
    </div>
  );
}

export function SocialFields({ social, onChange }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {SOCIALS.map((s) => (
        <Input key={s.key} label={s.label} type="url" inputMode="url" value={social[s.key] || ""} placeholder={s.placeholder} onChange={(e) => onChange({ ...social, [s.key]: e.target.value })} />
      ))}
    </div>
  );
}

export function LinkListEditor({ links, onChange, addLabel = "Add link", labelPh = "Label", hrefPh = "/p/page or https://…" }) {
  const upd = (i, patch) => onChange(links.map((l, n) => (n === i ? { ...l, ...patch } : l)));
  return (
    <div className="flex flex-col gap-2">
      {links.length === 0 && <p className="text-body text-ink-muted">No links yet.</p>}
      {links.map((l, i) => (
        <div key={i} className="grid grid-cols-[1fr_auto] items-center gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
          <MiniInput aria-label="Link label" placeholder={labelPh} value={l.label} onChange={(e) => upd(i, { label: e.target.value })} />
          <MiniInput aria-label="Link address" className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto" placeholder={hrefPh} value={l.href} onChange={(e) => upd(i, { href: e.target.value })} />
          <Button size="sm" variant="ghost" aria-label="Remove link" icon={X} onClick={() => onChange(links.filter((_, n) => n !== i))} />
        </div>
      ))}
      <Button size="sm" variant="secondary" icon={Plus} className="self-start" onClick={() => onChange([...links, { label: "", href: "" }])}>{addLabel}</Button>
    </div>
  );
}

export function ColumnsEditor({ columns, onChange }) {
  const upd = (i, patch) => onChange(columns.map((c, n) => (n === i ? { ...c, ...patch } : c)));
  return (
    <div className="flex flex-col gap-3">
      {columns.length === 0 && <p className="text-body text-ink-muted">No custom columns — "Shop" and "Help" columns are generated automatically.</p>}
      {columns.map((c, i) => (
        <div key={i} className="rounded-card border border-border p-3">
          <div className="mb-3 flex items-center gap-2">
            <MiniInput aria-label="Column title" placeholder="Column title" className="font-semibold" value={c.title} onChange={(e) => upd(i, { title: e.target.value })} />
            <Button size="sm" variant="ghost" icon={Trash} aria-label="Remove column" onClick={() => onChange(columns.filter((_, n) => n !== i))} />
          </div>
          <LinkListEditor links={c.links} onChange={(links) => upd(i, { links })} />
        </div>
      ))}
      {columns.length < 4 && <Button size="sm" variant="secondary" icon={Plus} className="self-start" onClick={() => onChange([...columns, { title: "", links: [{ label: "", href: "" }] }])}>Add column</Button>}
    </div>
  );
}

export function NewsletterSwitch({ checked, onChange }) {
  return <Switch label="Newsletter sign-up in the footer" description="Shoppers can leave their email; their emails are saved with your store data." checked={checked} onChange={onChange} />;
}

const DENSITY_HINT = {
  compact: "Tighter gaps: more products visible at once.",
  comfortable: "Balanced spacing (recommended).",
  spacious: "Airy, editorial feel with larger gaps.",
};

export function DensityField({ layout, onChange }) {
  const value = layout?.density || "comfortable";
  return (
    <div className="flex flex-col gap-3">
      <Segmented label="Product grid spacing" value={value} onChange={(density) => onChange({ ...layout, density })} options={DENSITIES} />
      <p className="text-caption text-ink-muted">{DENSITY_HINT[value]} Applies to every product grid and rail on the storefront.</p>
    </div>
  );
}
