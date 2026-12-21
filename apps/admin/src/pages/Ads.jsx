import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowSquareOut, Eye, FileText, Megaphone, Plus, ShieldCheck, SlidersHorizontal, Stack, X } from "@phosphor-icons/react";
import { AD_PLACEMENT_LABELS } from "@looq-store/shared";
import { Button, Input, SkeletonBlock, Switch, Textarea, toast } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { GOOGLE_ORIGINS, IAB_ROWS, PROVIDERS, SLOT_OPTIONS, cleanAds, cspSnippet, mergeAds, originOf, slotSizeText, validateAds, SLOT_LABELS } from "../lib/ads";
import { mergeConfig } from "../lib/storefront";
import { errMsg, stable, useAsync } from "../lib/util";
import { Card, CodeBlock, Collapsible, ErrorState, Labeled, MiniInput, MiniSelect, MiniTextarea, Notice, PageHeader, Pill, Tabs } from "../components/common";
import { PreviewLayout } from "../components/LivePreview";
import SlotPreviewDialog from "../components/ads/SlotPreview";
import Creatives from "../components/ads/Creatives";
import { useAssistantApplier, useAssistantContext } from "../assistant";
import { adsReducers, cleanCreativePrefill } from "../assistant/reducers";

const TABS = [
  { id: "providers", label: "Providers", icon: SlidersHorizontal },
  { id: "placements", label: "Placements", icon: Stack },
  { id: "creatives", label: "Direct ads", icon: Megaphone },
  { id: "adstxt", label: "ads.txt & CSP", icon: ShieldCheck },
];

const ADS_ROUTES = [{ value: "/shop", label: "Product list (in-feed ads)" }];

/* ------------------------------------------------------------ providers */
function ProvidersTab({ ads, set, errors }) {
  const setG = (patch) => set({ google: { ...ads.google, ...patch } });
  const setT = (patch) => set({ thirdparty: { ...ads.thirdparty, ...patch } });
  return (
    <div className="flex flex-col gap-6">
      <Card title="Ads on your storefront" description="Master switch. Ads never appear on checkout or payment pages — there is no placement for them by design.">
        <Switch label="Show ads" description="Off = no ad slots, no ad scripts, no ad requests." checked={ads.enabled} onChange={(enabled) => set({ enabled })} />
      </Card>

      <Card title="Visitor consent" description="Required for ad personalisation in many regions (GDPR / ePrivacy / DPDP).">
        <div className="flex flex-col gap-4">
          <Switch label="Ask for consent first" description="Show a cookie banner and only load Google / third-party scripts after the visitor accepts." checked={ads.consent.required} onChange={(required) => set({ consent: { ...ads.consent, required } })} />
          <Switch label="Google Consent Mode v2" description="Sends default-denied signals and updates them when the visitor chooses." checked={ads.consent.googleConsentMode} onChange={(googleConsentMode) => set({ consent: { ...ads.consent, googleConsentMode } })} />
          {!ads.consent.required && (ads.google.enabled || ads.thirdparty.enabled) && (
            <Notice tone="warning" title="Consent is off">Loading ad scripts without consent may breach privacy law in the EU, UK and India. Keep this on unless you only serve visitors where it's not required.</Notice>
          )}
        </div>
      </Card>

      <Card title="Google" description="AdSense or Google Ad Manager (GAM).">
        <div className="flex flex-col gap-4">
          <Switch label="Enable Google ads" checked={ads.google.enabled} onChange={(enabled) => setG({ enabled })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="AdSense client id" placeholder="ca-pub-1234567890123456" value={ads.google.adsenseClientId} onChange={(e) => setG({ adsenseClientId: e.target.value.trim() })} error={errors.adsenseClientId} spellCheck={false} />
            <Input label="GAM network code" hint="Optional — for Google Ad Manager." placeholder="12345678" inputMode="numeric" value={ads.google.gamNetworkCode} onChange={(e) => setG({ gamNetworkCode: e.target.value.trim() })} error={errors.gamNetworkCode} />
          </div>
          <p className="text-caption text-ink-muted">Ad unit ids are set per placement. Add Google's origins to your CSP and publish your <code>ads.txt</code> (see the “ads.txt & CSP” tab).</p>
        </div>
      </Card>

      <Card title="Third-party network" description="Any provider that gives you a script and an ad tag.">
        <div className="flex flex-col gap-4">
          <Switch label="Enable third-party ads" checked={ads.thirdparty.enabled} onChange={(enabled) => setT({ enabled })} />
          <Input label="Provider script URL" type="url" inputMode="url" placeholder="https://cdn.adnetwork.example/ads.js" value={ads.thirdparty.scriptUrl} onChange={(e) => setT({ scriptUrl: e.target.value.trim() })} error={errors.scriptUrl} hint="Loaded once, after consent. Tags are rendered in sandboxed frames." />
        </div>
      </Card>

      <Card title="Always available" description="These need no setup.">
        <ul className="grid gap-3 sm:grid-cols-2">
          <li className="rounded-card border border-border p-3"><p className="text-body font-semibold text-ink">Direct / house ads</p><p className="text-caption text-ink-muted">Your own banners and sponsor creatives, served by your server. Manage them in “Direct ads”.</p></li>
          <li className="rounded-card border border-border p-3"><p className="text-body font-semibold text-ink">Sponsored products</p><p className="text-caption text-ink-muted">Products flagged “Sponsored” on the Products page, shown with an Ad label in grids and rails.</p></li>
        </ul>
      </Card>
    </div>
  );
}

/* ----------------------------------------------------------- placements */
function PlacementRow({ p, ads, errors = {}, onChange, onPreview }) {
  const upd = (patch) => onChange({ ...p, ...patch });
  const providerOff = (p.provider === "google" && !ads.google.enabled) || (p.provider === "thirdparty" && !ads.thirdparty.enabled);
  return (
    <li className={`rounded-card border bg-surface p-4 ${Object.keys(errors).length ? "border-danger/50" : "border-border"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-body font-semibold text-ink">{AD_PLACEMENT_LABELS[p.id]}</h3>
          <p className="font-mono text-caption text-ink-muted">{p.id}</p>
        </div>
        <div className="flex items-center gap-3">
          <Button size="sm" variant="secondary" icon={Eye} onClick={onPreview}>Preview</Button>
          <Switch checked={p.enabled} onChange={(enabled) => upd({ enabled })} aria-label={`${p.enabled ? "Disable" : "Enable"} ${AD_PLACEMENT_LABELS[p.id]}`} />
        </div>
      </div>
      <AnimatePresence initial={false}>
        {p.enabled && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
            <div className="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              <Labeled label="Provider" error={errors.provider || (providerOff ? "Switch this provider on in Providers first" : undefined)}>
                {(id) => <MiniSelect id={id} value={p.provider} onChange={(provider) => upd({ provider })} options={PROVIDERS.map((x) => ({ value: x.value, label: x.label }))} />}
              </Labeled>
              <Labeled label="Desktop slot" hint={slotSizeText(p.desktop)}>{(id) => <MiniSelect id={id} value={p.desktop} onChange={(desktop) => upd({ desktop })} options={SLOT_OPTIONS} />}</Labeled>
              <Labeled label="Mobile slot" hint={slotSizeText(p.mobile)}>{(id) => <MiniSelect id={id} value={p.mobile} onChange={(mobile) => upd({ mobile })} options={SLOT_OPTIONS} />}</Labeled>
              {p.id === "listing.infeed" && (
                <Labeled label="Insert one ad every N products" error={errors.everyN}>
                  {(id) => <MiniInput id={id} type="number" min="2" max="50" step="1" value={p.everyN ?? ""} onChange={(e) => upd({ everyN: e.target.value === "" ? undefined : Number(e.target.value) })} />}
                </Labeled>
              )}
              <Labeled label="Max per visit (session)" hint="0 = unlimited" error={errors.frequencyCapPerSession}>
                {(id) => <MiniInput id={id} type="number" min="0" max="100" step="1" value={p.frequencyCapPerSession ?? 0} onChange={(e) => upd({ frequencyCapPerSession: e.target.value === "" ? 0 : Number(e.target.value) })} />}
              </Labeled>
              {p.provider === "google" && (
                <Labeled label="Google ad slot" hint="AdSense slot id, or a GPT path like /1234/home_top" error={errors.googleSlot} className="sm:col-span-2 2xl:col-span-1">
                  {(id) => <MiniInput id={id} value={p.googleSlot || ""} placeholder="1234567890 or /1234/home_top" onChange={(e) => upd({ googleSlot: e.target.value.trim() })} spellCheck={false} className={errors.googleSlot ? "border-danger" : ""} />}
                </Labeled>
              )}
            </div>
            {p.provider === "thirdparty" && (
              <Labeled label="Ad tag (HTML / JS snippet)" error={errors.thirdpartySnippet} className="mt-3"
                hint="Rendered inside a sandboxed iframe. Use {{w}} and {{h}} where the provider needs the slot's width and height — they're replaced with the pixel size of the slot for the visitor's device.">
                {(id) => <MiniTextarea id={id} rows={5} spellCheck={false} className={`font-mono text-[12.5px] ${errors.thirdpartySnippet ? "border-danger" : ""}`} placeholder={'<ins class="adslot" data-w="{{w}}" data-h="{{h}}"></ins>'} value={p.thirdpartySnippet || ""} onChange={(e) => upd({ thirdpartySnippet: e.target.value })} />}
              </Labeled>
            )}
            {p.provider === "sponsored" && <p className="mt-3 text-caption text-ink-muted">Fills from products flagged “Sponsored”; always labelled “Ad”. The slot sizes above only affect banner-style layouts.</p>}
            {p.provider === "direct" && <p className="mt-3 text-caption text-ink-muted">Fills from your active direct ads that include this placement. Upload creatives at exactly the slot size for a sharp result.</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

function PlacementsTab({ ads, set, errors }) {
  const [prev, setPrev] = useState(null);
  const upd = (np) => set({ placements: ads.placements.map((p) => (p.id === np.id ? np : p)) });
  return (
    <div className="flex flex-col gap-6">
      <Notice tone="info" title="No ads at checkout or payment">Ads are never shown on checkout or payment pages, so there is no placement for them. Pick a provider per spot; each placement has a desktop and a mobile slot.</Notice>
      <ul className="flex flex-col gap-3" aria-label="Ad placements">
        {ads.placements.map((p) => <PlacementRow key={p.id} p={p} ads={ads} errors={errors[p.id]} onChange={upd} onPreview={() => setPrev(p)} />)}
      </ul>
      <Collapsible title="Standard ad sizes (IAB)" icon={FileText}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-left">
            <thead><tr className="border-b border-border text-caption uppercase tracking-wide text-ink-muted"><th className="py-2 pr-4 font-medium">Name</th><th className="py-2 pr-4 font-medium">Size (px)</th><th className="py-2 font-medium">Typical use</th></tr></thead>
            <tbody>
              {IAB_ROWS.map((r) => (
                <tr key={r.type} className="border-b border-border/60 last:border-0 text-body">
                  <td className="py-2 pr-4 font-medium text-ink">{SLOT_LABELS[r.type]}</td>
                  <td className="py-2 pr-4 tabular-nums text-ink">{slotSizeText(r.type).replace(" · ", " ")}</td>
                  <td className="py-2 text-ink-muted">{r.use}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Collapsible>
      <SlotPreviewDialog placement={prev ? ads.placements.find((p) => p.id === prev.id) : null} onClose={() => setPrev(null)} />
    </div>
  );
}

/* --------------------------------------------------------- ads.txt + CSP */
function AdsTxtTab({ ads, set, errors }) {
  const [draft, setDraft] = useState("");
  const list = ads.cspAllowlist;
  const snippet = useMemo(() => cspSnippet(list.filter((_, i) => !errors.csp[i])), [list, errors.csp]);
  const thirdOrigin = originOf(ads.thirdparty.scriptUrl);
  const addOrigins = (arr) => {
    const have = new Set(list.map((x) => x.trim().toLowerCase()));
    const add = arr.filter((o) => o && !have.has(o.toLowerCase()));
    if (add.length) set({ cspAllowlist: [...list, ...add] });
    else toast.info("Those origins are already in the list.");
  };
  const addDraft = () => { const v = draft.trim(); if (!v) return; addOrigins([v]); setDraft(""); };
  const lineCount = ads.adsTxt.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith("#")).length;

  return (
    <div className="flex flex-col gap-6">
      <Card title="ads.txt" description="Declares which networks may sell your ad space. Served at /ads.txt on your storefront domain — ad networks check it before paying you.">
        <div className="flex flex-col gap-3">
          <Textarea label="ads.txt lines" rows={7} spellCheck={false} placeholder={"google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\nexample-network.com, 98765, RESELLER"} value={ads.adsTxt} onChange={(e) => set({ adsTxt: e.target.value })} className="[&_textarea]:font-mono [&_textarea]:text-[13px]" />
          {errors.adsTxt.length > 0 ? (
            <Notice tone="error" title={`${errors.adsTxt.length} line${errors.adsTxt.length === 1 ? "" : "s"} need a look`}>
              <ul className="list-disc pl-4">{errors.adsTxt.slice(0, 8).map((e, i) => <li key={i}>Line {e.line}: {e.msg}</li>)}{errors.adsTxt.length > 8 && <li>…and {errors.adsTxt.length - 8} more</li>}</ul>
            </Notice>
          ) : (
            <p className="text-caption text-ink-muted">Format: <code>domain, publisher-id, DIRECT|RESELLER[, certification-id]</code>. {lineCount ? `${lineCount} valid line${lineCount === 1 ? "" : "s"}.` : "Lines starting with # are comments."}</p>
          )}
        </div>
      </Card>

      <Card title="Content-Security-Policy allow-list" description="Ad providers load scripts, frames and images from their own domains. Browsers block them unless your hosting headers allow those origins.">
        <div className="flex flex-col gap-4">
          <ul className="flex flex-col gap-2" aria-label="Allowed origins">
            {list.length === 0 && <li className="text-body text-ink-muted">No extra origins. Not needed for direct ads or sponsored products.</li>}
            {list.map((o, i) => (
              <li key={i}>
                <div className="flex items-center gap-2">
                  <MiniInput aria-label={`Allowed origin ${i + 1}`} value={o} spellCheck={false} className={errors.csp[i] ? "border-danger" : ""} onChange={(e) => set({ cspAllowlist: list.map((x, n) => (n === i ? e.target.value.trim() : x)) })} />
                  <Button size="sm" variant="ghost" icon={X} aria-label={`Remove ${o}`} onClick={() => set({ cspAllowlist: list.filter((_, n) => n !== i) })} />
                </div>
                {errors.csp[i] && <p role="alert" className="mt-1 text-caption text-danger">{errors.csp[i]}</p>}
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <MiniInput aria-label="Add an origin" placeholder="https://ads.example.com" value={draft} spellCheck={false} onChange={(e) => setDraft(e.target.value.trim())} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addDraft(); } }} />
            <Button size="sm" variant="secondary" icon={Plus} onClick={addDraft} disabled={!draft}>Add</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => addOrigins(GOOGLE_ORIGINS)}>Add Google ad origins</Button>
            {thirdOrigin && <Button size="sm" variant="ghost" onClick={() => addOrigins([thirdOrigin])}>Add {thirdOrigin.replace("https://", "")}</Button>}
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="text-label font-semibold text-ink">Add this to your hosting headers</h3>
            {snippet ? <CodeBlock label="Content-Security-Policy" code={snippet} /> : <p className="text-body text-ink-muted">Add an origin above to generate the snippet.</p>}
            <Notice tone="info" title="This list doesn't change your hosting by itself">
              Open the storefront's <code>_headers</code> (Cloudflare Pages), <code>netlify.toml</code> or <code>vercel.json</code> and merge these origins into the matching <code>script-src</code>, <code>frame-src</code>, <code>img-src</code> and <code>connect-src</code> directives of your existing policy, then redeploy. The server also reads this list to keep its own responses consistent.
            </Notice>
          </div>
        </div>
      </Card>
    </div>
  );
}

/* ----------------------------------------------------------------- page */
export default function Ads() {
  const reduced = useReducedMotion();
  const { storefront } = useAdmin();
  const q = useAsync(async () => { const r = await api.ads(); return r?.config || r; }, []);
  const sf = useAsync(() => (storefront ? Promise.resolve(storefront) : api.storefront()), [storefront ? 1 : 0]);
  const [tab, setTab] = useState("providers");
  const [ads, setAds] = useState(null);
  const [baseline, setBaseline] = useState("");
  const [saving, setSaving] = useState(false);
  const [okFlag, setOkFlag] = useState(false);
  const [prefill, setPrefill] = useState(null);

  useEffect(() => {
    if (q.data && !ads) { const m = mergeAds(q.data); setAds(m); setBaseline(stable(m)); }
  }, [q.data, ads]);

  const dirty = !!ads && stable(ads) !== baseline;
  useEffect(() => {
    if (!dirty) return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const errors = useMemo(() => (ads ? validateAds(ads) : null), [ads]);
  const counts = useMemo(() => errors && ({
    providers: Object.keys(errors.providers).length,
    placements: Object.keys(errors.placements).length,
    adstxt: errors.adsTxt.length + Object.keys(errors.csp).length,
  }), [errors]);
  const total = counts ? counts.providers + counts.placements + counts.adstxt : 0;

  const previewProps = useMemo(() => ({ config: sf.data ? mergeConfig(sf.data) : null, ads: ads ? cleanAds(ads) : undefined, defaultRoute: "/", routes: ADS_ROUTES }), [sf.data, ads]);

  useAssistantContext(ads ? {
    entityType: "ads",
    draft: { enabled: ads.enabled, google: { enabled: ads.google.enabled }, thirdparty: { enabled: ads.thirdparty.enabled }, placements: ads.placements.map(({ thirdpartySnippet, ...p }) => p) },
  } : null, 5);
  useAssistantApplier("ads", ads ? {
    draft: ads, setDraft: setAds, reducers: adsReducers,
    actions: { create_creative: (op) => { setTab("creatives"); setPrefill(cleanCreativePrefill(op.creative)); return true; } },
  } : null, 5);

  if (q.error && !ads) return (<><PageHeader title="Ads" /><Card><ErrorState error={q.error} onRetry={q.reload} title="Couldn't load your ad settings" /></Card></>);
  if (!ads) return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-4">
      <SkeletonBlock className="h-9 w-40" rounded="rounded-pill" />
      <SkeletonBlock className="h-11 w-full" rounded="rounded-pill" />
      <SkeletonBlock className="h-40 w-full" rounded="rounded-card" />
      <SkeletonBlock className="h-56 w-full" rounded="rounded-card" />
    </div>
  );

  const set = (patch) => setAds((a) => ({ ...a, ...patch }));
  const save = async () => {
    if (total) {
      const first = counts.providers ? "providers" : counts.placements ? "placements" : "adstxt";
      setTab(first);
      toast.error("Please fix the highlighted fields first.");
      return;
    }
    setSaving(true);
    try {
      const res = await api.saveAds(cleanAds(ads));
      const m = mergeAds(res?.config || res || cleanAds(ads));
      setAds(m); setBaseline(stable(m)); setOkFlag(true);
      toast.success("Ad settings saved");
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };

  const tabs = TABS.map((t) => ({ ...t, badge: counts[t.id] || 0 }));
  const showPreview = tab === "providers" || tab === "placements";

  return (
    <>
      <PageHeader title="Ads" description="Run Google, third-party, direct and sponsored-product ads on your storefront — in standard sizes, with consent handled." />

      <div className="sticky top-16 z-20 -mx-4 mb-5 border-b border-border bg-surface/90 px-4 py-2.5 backdrop-blur lg:-mx-8 lg:px-8">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-label text-ink-muted" aria-live="polite">
            <span className={`h-2 w-2 rounded-full ${total ? "bg-danger" : dirty ? "bg-warning" : "bg-success"}`} aria-hidden="true" />
            {total ? `${total} field${total === 1 ? "" : "s"} to fix` : dirty ? "Unsaved changes" : "All changes saved"}
            <span className="hidden text-caption sm:inline">· Direct ads save on their own</span>
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" disabled={!dirty || saving} onClick={() => setAds(JSON.parse(baseline))}>Discard</Button>
            <Button loading={saving} success={okFlag} onSuccessDone={() => setOkFlag(false)} disabled={!dirty} onClick={save}>Save changes</Button>
          </div>
        </div>
      </div>

      <Tabs tabs={tabs} value={tab} onChange={setTab} label="Ad settings" layoutId="ads-tab" className="mb-6" />

      <PreviewLayout previewProps={previewProps} show={showPreview} title="Storefront preview">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
            initial={reduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
          >
            {tab === "providers" && <ProvidersTab ads={ads} set={set} errors={errors.providers} />}
            {tab === "placements" && <PlacementsTab ads={ads} set={set} errors={errors.placements} />}
            {tab === "creatives" && <Creatives prefill={prefill} onPrefillUsed={() => setPrefill(null)} />}
            {tab === "adstxt" && <AdsTxtTab ads={ads} set={set} errors={errors} />}
          </motion.div>
        </AnimatePresence>
      </PreviewLayout>
    </>
  );
}
