import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { ArrowSquareOut, DownloadSimple, FileArrowUp, Rocket } from "@phosphor-icons/react";
import { Button, Input, SkeletonBlock, Textarea, toast } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { SWATCHES, mergeConfig } from "../lib/storefront";
import { contrastWithWhite, downloadBlob, errMsg, isHex, safeHttpUrl, useAsync, useStorefrontUrl, useUnsavedGuard } from "../lib/util";
import { Card, ErrorState, Notice, PageHeader } from "../components/common";
import { ColumnsEditor, ContactFields, DensityField, LinkListEditor, LogoField, NewsletterSwitch, SocialFields } from "../components/StorefrontFields";
import { PreviewLayout } from "../components/LivePreview";
import { useAssistantApplier, useAssistantContext } from "../assistant";
import { storefrontReducers } from "../assistant/reducers";

const stable = (o) => JSON.stringify(o);
/** The fields this page edits. Everything else (home sections, pages, order modes, theme…) belongs to other pages and is never sent from here. */
const OWN_KEYS = ["storeName", "tagline", "logoUrl", "accent", "hero", "announcement", "layout", "contact", "social", "footer"];
const pick = (o) => Object.fromEntries(OWN_KEYS.map((k) => [k, o[k]]));

export default function StorefrontPage() {
  const { setStorefront } = useAdmin();
  const navigate = useNavigate();
  const q = useAsync(() => api.storefront(), []);
  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState(null);
  const [saving, setSaving] = useState(false);
  const [okFlag, setOkFlag] = useState(false);
  const [importing, setImporting] = useState(false);
  const [storeUrl, setStoreUrl] = useStorefrontUrl();
  const importRef = useRef(null);

  useEffect(() => {
    if (q.data && !saved) { const m = mergeConfig(q.data); setDraft(m); setSaved(m); }
  }, [q.data, saved]);

  const dirty = useMemo(() => !!draft && !!saved && stable(draft) !== stable(saved), [draft, saved]);

  // warn before leaving (tab close and in-app links) with unsaved work
  useUnsavedGuard(dirty);

  useAssistantContext(draft ? { entityType: "storefront", label: draft.storeName, draft: { ...draft, home: undefined } } : null, 5);
  useAssistantApplier("storefront", draft ? { draft, setDraft, reducers: storefrontReducers } : null, 5);

  if (q.error && !draft) return (<><PageHeader title="Storefront" /><Card><ErrorState error={q.error} onRetry={q.reload} title="Couldn't load your storefront settings" /></Card></>);
  if (!draft) return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-4">
      <SkeletonBlock className="h-9 w-56" rounded="rounded-pill" />
      <SkeletonBlock className="h-48 w-full" rounded="rounded-card" />
      <SkeletonBlock className="h-64 w-full" rounded="rounded-card" />
    </div>
  );

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const setIn = (key, patch) => setDraft((d) => ({ ...d, [key]: { ...d[key], ...patch } }));
  const ratio = contrastWithWhite(draft.accent);
  const accentBad = !isHex(draft.accent);
  const storeHref = safeHttpUrl(storeUrl);

  const save = async () => {
    if (accentBad) { toast.error("The accent colour must be a hex value like #d6001c."); return; }
    setSaving(true);
    try {
      const sent = pick(draft);
      const res = mergeConfig(await api.saveStorefront(sent));
      // take the server's version of the fields we saved, but keep anything typed while the request was in flight
      const own = pick(res);
      setSaved((s) => ({ ...s, ...own }));
      setDraft((d) => ({ ...d, ...Object.fromEntries(OWN_KEYS.filter((k) => stable(d[k]) === stable(sent[k])).map((k) => [k, own[k]])) }));
      setStorefront(res); setOkFlag(true);
      toast.success("Storefront saved");
    } catch (e) {
      toast.error(errMsg(e));
    } finally { setSaving(false); }
  };

  const importFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!/\.(csv|json)$/i.test(f.name)) { toast.error("Choose a .csv or .json file."); return; }
    setImporting(true);
    try {
      const res = await api.importStorefront(await f.arrayBuffer(), f.name);
      const m = mergeConfig(res?.config);
      setSaved(m); setDraft(m); setStorefront(m);
      toast.success("Imported — your storefront is updated");
    } catch (err) {
      toast.error(errMsg(err));
    } finally { setImporting(false); }
  };

  const exportJson = () => downloadBlob(new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" }), "storefront.json");

  return (
    <>
      <PageHeader
        title="Storefront"
        description="Brand your shop, write the homepage hero and fill in the footer. The preview on the right is your real storefront and updates as you type."
        actions={
          <>
            <Button variant="secondary" icon={Rocket} onClick={() => navigate("/onboarding")}>Setup wizard</Button>
            <Button variant="secondary" icon={FileArrowUp} loading={importing} onClick={() => importRef.current?.click()}>Import CSV / JSON</Button>
            <Button variant="secondary" icon={DownloadSimple} onClick={exportJson}>Export JSON</Button>
            <input ref={importRef} type="file" accept=".csv,.json" className="hidden" onChange={importFile} />
          </>
        }
      />

      {/* sticky save bar */}
      <div className="sticky top-16 z-20 -mx-4 mb-5 border-b border-border bg-surface/90 px-4 py-2.5 backdrop-blur lg:-mx-8 lg:px-8">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-label text-ink-muted" aria-live="polite">
            <span className={`h-2 w-2 rounded-full ${dirty ? "bg-warning" : "bg-success"}`} aria-hidden="true" />
            {dirty ? "Unsaved changes" : "All changes saved"}
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" disabled={!dirty || saving} onClick={() => setDraft(saved)}>Discard</Button>
            <Button loading={saving} success={okFlag} onSuccessDone={() => setOkFlag(false)} disabled={!dirty} onClick={save}>Save changes</Button>
          </div>
        </div>
      </div>

      <PreviewLayout previewProps={{ config: draft, defaultRoute: "/" }}>
        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Brand" description="Your name, tagline and logo appear in the header and footer.">
            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Store name" value={draft.storeName} onChange={(e) => set({ storeName: e.target.value })} maxLength={60} />
                <Input label="Tagline" value={draft.tagline} onChange={(e) => set({ tagline: e.target.value })} maxLength={120} />
              </div>
              <LogoField value={draft.logoUrl} onChange={(v) => set({ logoUrl: v })} />
            </div>
          </Card>

          <Card title="Accent colour" description="Used for buttons, badges and highlights on the storefront.">
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-end gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label text-ink">Pick</span>
                  <input type="color" aria-label="Accent colour" value={isHex(draft.accent) ? draft.accent : "#d6001c"} onChange={(e) => set({ accent: e.target.value })} className="h-12 w-16 cursor-pointer rounded-tile border border-border bg-surface p-1" />
                </label>
                <Input label="Colour code" value={draft.accent} onChange={(e) => set({ accent: e.target.value.trim() })} maxLength={7} className="max-w-[10rem]" error={accentBad ? "Use a colour code like #d6001c" : undefined} />
                <div className="flex flex-wrap gap-2 pb-1.5" role="group" aria-label="Colour swatches">
                  {SWATCHES.map((c) => (
                    <button key={c} type="button" aria-label={`Use ${c}`} aria-pressed={draft.accent.toLowerCase() === c} onClick={() => set({ accent: c })}
                      style={{ background: c }}
                      className={`h-9 w-9 rounded-full border-2 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 ${draft.accent.toLowerCase() === c ? "border-ink" : "border-surface shadow-[0_0_0_1px_var(--ls-border)]"}`} />
                  ))}
                </div>
              </div>
              <AnimatePresence>
                {ratio !== null && ratio < 4.5 && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <Notice tone="warning" title="This colour is quite light">
                      White text on it has a contrast of {ratio.toFixed(1)}:1 (4.5:1 is recommended), so button labels may be hard to read. Try a darker shade.
                    </Notice>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Card>

          <Card title="Homepage hero" description="The top of your shop. Without a banner picture of your own, it shows your newest products with their prices. The preview shows what buyers get.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Eyebrow" value={draft.hero.eyebrow} onChange={(e) => setIn("hero", { eyebrow: e.target.value })} maxLength={40} />
              <Input label="Button text" value={draft.hero.cta} onChange={(e) => setIn("hero", { cta: e.target.value })} maxLength={30} />
              <Input label="Headline" value={draft.hero.title} onChange={(e) => setIn("hero", { title: e.target.value })} maxLength={90} className="sm:col-span-2" />
              <Textarea label="Sub-headline" value={draft.hero.subtitle} onChange={(e) => setIn("hero", { subtitle: e.target.value })} rows={2} maxLength={200} className="sm:col-span-2" />
              <Input label="Banner image (link)" hint="Paste a link to a wide photo, at least 1600 px across." type="url" inputMode="url" value={draft.hero.imageUrl} onChange={(e) => setIn("hero", { imageUrl: e.target.value })} className="sm:col-span-2" placeholder="https://…" />
            </div>
          </Card>

          <Card title="Announcement bar" description="A thin strip above the header. Leave empty to hide it.">
            <Input label="Announcement" value={draft.announcement} onChange={(e) => set({ announcement: e.target.value })} maxLength={140} placeholder="Free shipping on orders over $50" />
          </Card>

          <Card title="Product grid spacing" description="How much air sits between products in grids and rails. Row gaps are always larger than column gaps.">
            <DensityField layout={draft.layout} onChange={(layout) => set({ layout })} />
          </Card>

          <Card title="Contact" description="Shown in the footer and on the order-tracking page.">
            <ContactFields contact={draft.contact} onChange={(contact) => set({ contact })} />
          </Card>

          <Card title="Social links" description="Only filled-in links are shown.">
            <SocialFields social={draft.social} onChange={(social) => set({ social })} />
          </Card>

          <Card title="Footer" description="“Shop” and “Help” columns are generated automatically; add your own below.">
            <div className="flex flex-col gap-6">
              <div>
                <h3 className="mb-2 text-label font-semibold text-ink">Custom columns</h3>
                <ColumnsEditor columns={draft.footer.columns} onChange={(columns) => setIn("footer", { columns })} />
              </div>
              <div>
                <h3 className="mb-2 text-label font-semibold text-ink">Legal links</h3>
                <LinkListEditor links={draft.footer.legalLinks} onChange={(legalLinks) => setIn("footer", { legalLinks })} addLabel="Add legal link" labelPh="Privacy policy" hrefPh="/p/privacy" />
              </div>
              <Input label="Copyright line" value={draft.footer.copyright} onChange={(e) => setIn("footer", { copyright: e.target.value })} placeholder={`© ${new Date().getFullYear()} ${draft.storeName}`} hint="Leave empty to use the default." />
              <NewsletterSwitch checked={draft.footer.newsletter} onChange={(v) => setIn("footer", { newsletter: v })} />
            </div>
          </Card>

          <Card title="Your storefront link" description="Where this admin finds your storefront — used by the live preview and the “Open storefront” shortcut. Saved in this browser.">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Input label="Your shop's web address" type="url" inputMode="url" value={storeUrl} onChange={(e) => setStoreUrl(e.target.value.trim())} error={storeUrl && !storeHref ? "Enter the full address, starting with https://" : undefined} className="flex-1" />
              {storeHref && <a href={storeHref} target="_blank" rel="noopener noreferrer" className="mb-1.5 inline-flex h-9 items-center gap-1.5 rounded-pill px-3 text-label text-ink hover:bg-tile">Open <ArrowSquareOut size={15} aria-hidden="true" /></a>}
            </div>
          </Card>
        </div>

      </PreviewLayout>
    </>
  );
}
