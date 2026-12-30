import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { DEFAULT_PAGES, STORE_PAGE_KEYS } from "@looq-store/shared";
import { Button, SkeletonBlock, toast } from "@looq-store/shared/ui";
import { useStorefrontDraft } from "../lib/useStorefrontDraft";
import { Card, ErrorState, PageHeader, Tabs } from "../components/common";
import BrandingTab, { brandingErrors } from "../components/branding/BrandingTab";
import PagesTab, { PAGE_MAX } from "../components/branding/PagesTab";

const TABS = [
  { id: "brand", label: "Branding" },
  { id: "pages", label: "Pages" },
];

/** Empty or template-identical pages are not stored (empty = the server uses the template). */
const normalize = (cfg) => {
  const pages = {};
  STORE_PAGE_KEYS.forEach((k) => { const v = cfg.pages?.[k]; if (typeof v === "string" && v.trim() && v !== DEFAULT_PAGES[k]) pages[k] = v; });
  return { ...cfg, pages };
};
const toPayload = (d) => {
  const pages = {};
  STORE_PAGE_KEYS.forEach((k) => { const v = d.pages?.[k]; pages[k] = typeof v === "string" && v.trim() && v !== DEFAULT_PAGES[k] ? v : ""; });
  return {
    storeName: d.storeName.trim(),
    tagline: d.tagline,
    logoUrl: d.logoUrl,
    faviconUrl: d.faviconUrl,
    accent: d.accent,
    theme: d.theme,
    ...(d.seo ? { seo: { homeTitle: (d.seo.homeTitle || "").trim(), homeDescription: (d.seo.homeDescription || "").trim() } } : {}),
    contact: d.contact,
    // the server only takes https links: upgrade a typed http:// one
    social: Object.fromEntries(Object.entries(d.social || {}).map(([k, v]) => [k, typeof v === "string" ? v.trim().replace(/^http:\/\//i, "https://") : v])),
    pages,
    // whiteLabel is server controlled and never sent
  };
};

export default function Branding() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "pages" ? "pages" : "brand";
  const setTab = useCallback((t) => setParams(t === "pages" ? { tab: "pages" } : {}, { replace: true }), [setParams]);
  const f = useStorefrontDraft({ toPayload, normalize });
  const { draft, q } = f;

  if (q.error && !draft) return (<><PageHeader title="Branding" /><Card><ErrorState error={q.error} onRetry={q.reload} title="Couldn't load your branding" /></Card></>);
  if (!draft) return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-4">
      <SkeletonBlock className="h-9 w-56" rounded="rounded-pill" />
      <SkeletonBlock className="h-48 w-full" rounded="rounded-card" />
      <SkeletonBlock className="h-64 w-full" rounded="rounded-card" />
    </div>
  );

  const save = () => {
    const errs = brandingErrors(draft);
    const first = Object.values(errs)[0];
    if (first) { toast.error(first); if (tab !== "brand") setTab("brand"); return; }
    const tooLong = STORE_PAGE_KEYS.find((k) => (draft.pages[k] || "").length > PAGE_MAX);
    if (tooLong) { toast.error(`The ${tooLong} page is over ${PAGE_MAX} characters.`); return; }
    f.save("Branding saved");
  };

  return (
    <>
      <PageHeader title="Branding" description="Your name, colours, fonts, contact details and the legal and help pages of your shop. The preview is your real storefront and updates as you type." />
      <Tabs label="Branding sections" layoutId="branding-tabs" value={tab} onChange={setTab} tabs={TABS} className="mb-4" />

      <div className="sticky top-16 z-20 -mx-4 mb-5 border-b border-border bg-surface/90 px-4 py-2.5 backdrop-blur lg:-mx-8 lg:px-8">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-label text-ink-muted" aria-live="polite">
            <span className={`h-2 w-2 rounded-full ${f.dirty ? "bg-warning" : "bg-success"}`} aria-hidden="true" />
            {f.dirty ? "Unsaved changes" : "All changes saved"}
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" disabled={!f.dirty || f.saving} onClick={f.discard}>Discard</Button>
            <Button loading={f.saving} success={f.okFlag} onSuccessDone={() => f.setOkFlag(false)} disabled={!f.dirty} onClick={save}>Save changes</Button>
          </div>
        </div>
      </div>

      {tab === "brand" ? <BrandingTab draft={draft} set={f.set} setIn={f.setIn} /> : <PagesTab draft={draft} setIn={f.setIn} />}
    </>
  );
}
