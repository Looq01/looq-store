import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, ArrowSquareOut, ArrowsClockwise, CheckCircle, ShieldCheck, WarningCircle } from "@phosphor-icons/react";
import { Button, Input, SkeletonBlock, toast } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { SOURCES } from "../lib/sources";
import { mergeConfig } from "../lib/storefront";
import { errMsg, useAsync } from "../lib/util";
import { Brand } from "../components/Shell";
import { Notice, Pill } from "../components/common";
import SourceConnect from "../components/SourceConnect";
import SourceBadge, { CapabilityChips } from "../components/SourceBadge";
import ValidationReport from "../components/ValidationReport";
import { ContactFields, LogoField, NewsletterSwitch, SocialFields } from "../components/StorefrontFields";
import { ConnectionDetails } from "../components/SourceParts";
import { normaliseWhatsapp, prettyWhatsapp } from "./settings/OrderModes";

const STEPS = ["Name", "Logo", "Connect", "Map columns", "Validate", "Contact", "Done"];
const EASE = [0.22, 1, 0.36, 1];

// Unsaved answers, kept for this tab only. "Connect Google Sheet" (like a Google sign-in) leaves the page
// and comes back, which would otherwise throw away everything typed so far. Nothing here is secret.
const DRAFT_KEY = "looq.onboardingDraft";
function readDraft(email) {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
    return d && d.email === email ? d : null;
  } catch { return null; }
}
function writeDraft(draft) {
  try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* storage blocked or full */ }
}
function dropDraft() {
  try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* storage blocked */ }
}

function StepHead({ eyebrow, title, text }) {
  return (
    <div className="mb-6">
      <p className="text-label font-semibold uppercase tracking-widest text-accent-strong">{eyebrow}</p>
      <h1 className="mt-1 text-display text-ink">{title}</h1>
      {text && <p className="mt-2 text-body text-ink-muted">{text}</p>}
    </div>
  );
}

function DoneMark() {
  const reduced = useReducedMotion();
  return (
    <div className="relative mx-auto grid h-28 w-28 place-items-center">
      {!reduced && <motion.span className="absolute inset-0 rounded-full bg-accent-soft" initial={{ scale: 0.6, opacity: 0.9 }} animate={{ scale: 1.5, opacity: 0 }} transition={{ duration: 1.6, ease: "easeOut", repeat: Infinity, repeatDelay: 0.4 }} />}
      <motion.svg viewBox="0 0 64 64" className="relative h-24 w-24" fill="none" aria-hidden="true">
        <motion.circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="3" className="text-ink" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7, ease: EASE }} />
        <motion.path d="M20 33l8 8 16-17" stroke="var(--ls-accent)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: reduced ? 0 : 0.55, ease: EASE }} />
      </motion.svg>
    </div>
  );
}

const MAP_COPY = {
  ok: { tone: "success", title: "Your columns are mapped", text: "Every required field has a column. You can review or change the mapping any time." },
  needs_mapping: { tone: "warning", title: "Match your columns to ours", text: "Your catalogue stays offline until you confirm how your sheet's columns match our fields. We've pre-filled our best guesses." },
  needs_remap: { tone: "warning", title: "Your sheet's columns changed", text: "Open the mapping screen to fix what changed. Rows whose columns still exist keep working meanwhile." },
  unsupported: { tone: "info", title: "Nothing to map", text: "This source has its own product structure, so there are no column names to match. Continue to the next step." },
};
function MapColumnsStep({ onState }) {
  const [st, setSt] = useState({ loading: true, data: null, error: null });
  const load = () => {
    setSt((s) => ({ ...s, loading: true, error: null }));
    api.mapping().then((data) => { setSt({ loading: false, data, error: null }); onState?.(data.state); }).catch((error) => { setSt({ loading: false, data: null, error }); onState?.("unknown"); });
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (st.loading && !st.data) return <div role="status" aria-label="Loading" className="flex flex-col gap-3"><SkeletonBlock className="h-20 w-full" rounded="rounded-card" /><SkeletonBlock className="h-10 w-48" rounded="rounded-pill" /></div>;
  if (st.error) {
    const na = [404, 405, 501].includes(st.error.status);
    return <Notice tone={na ? "info" : "error"} title={na ? "Column mapping isn't available on this server yet" : "Couldn't read your columns"} action={na ? null : <Button size="sm" variant="secondary" onClick={load}>Retry</Button>}>{na ? "You can continue — your standard column names will be used." : st.error.message}</Notice>;
  }
  const d = st.data;
  const c = MAP_COPY[d.state] || MAP_COPY.ok;
  const missing = d.suggestions?.missingRequired?.length || 0;
  return (
    <div className="flex flex-col gap-4">
      <Notice tone={c.tone} title={c.title}>{c.text}</Notice>
      {d.state !== "unsupported" && (
        <>
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[["Columns found", d.headers?.length ?? 0], ["Required missing", missing], ["Issues", d.issues?.length ?? 0]].map(([k, v]) => (
              <div key={k} className="rounded-tile bg-tile px-3 py-2.5"><dt className="text-caption text-ink-muted">{k}</dt><dd className="text-title tabular-nums text-ink">{v}</dd></div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2">
            {/* opens in a new tab on purpose (no rel=noopener) so the sign-in carries over; the wizard keeps your answers */}
            <a href="/source/mapping" target="_blank" className="inline-flex"><Button type="button" icon={ArrowSquareOut}>{d.state === "ok" ? "Review mapping" : "Open the mapping screen"}</Button></a>
            <Button type="button" variant="secondary" icon={ArrowsClockwise} loading={st.loading} onClick={load}>I'm done — check again</Button>
          </div>
          <p className="flex items-start gap-2 text-caption text-ink-muted"><ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden="true" />We only read your sheet — we never write to your product rows.</p>
        </>
      )}
    </div>
  );
}

export default function Onboarding() {
  const { user, info, tenant, storefront, setStorefront, refreshInfo } = useAdmin();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  // back from Google's consent screen (?google=connected|error): resume at the Connect step, where the picker opens
  const [draft] = useState(() => readDraft(user?.email)); // what was typed before the page was last left
  const [step, setStep] = useState(() => (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("google") ? 2 : draft?.step ?? 0));
  const [dir, setDir] = useState(1);
  const [edits, setEdits] = useState(() => draft?.edits || {}); // only what the owner changed, not the saved config
  const [form, setForm] = useState(() => ({ ...mergeConfig(storefront), ...edits }));
  const [seeded, setSeeded] = useState(!!storefront);
  const [report, setReport] = useState(null);
  const [validating, setValidating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [mapState, setMapState] = useState(null);
  const [nameErr, setNameErr] = useState("");
  const [linked, setLinked] = useState(null); // outcome of the last connect attempt on this visit; null = none yet
  const [waInput, setWaInput] = useState(draft?.waInput ?? null); // null = not typed yet, show the saved number
  const [waErr, setWaErr] = useState("");
  const [waSaved, setWaSaved] = useState(""); // the number that will really receive orders, from the save response

  const src = useAsync(() => api.source(), []);
  const live = src.data?.info || info;

  // A returning owner whose own source already reads fine need not reconnect. The demo catalogue only counts once chosen.
  const alreadyConnected = !!live?.source && live.source !== "demo" && !!src.data?.report
    && !src.data.connection?.["Last error"] && !src.data.report.issues?.some((i) => i.code === "source_error");
  const connected = linked ?? alreadyConnected;

  // Medusa stores use the platform checkout only: the server refuses chat ordering for them.
  const canChat = live?.source !== "medusa" && tenant?.backend !== "medusa";
  const savedWa = form.orderModes.chat.whatsapp.number;
  const waText = waInput ?? (!savedWa ? "" : /^[6-9]\d{9}$/.test(savedWa) ? savedWa : `+${savedWa}`);
  const wa = normaliseWhatsapp(waText);

  const onConnected = (report, _kind, error) => {
    refreshInfo().catch(() => {});
    src.reload();
    setLinked(!error);
    if (error) return; // stay here: SourceConnect is showing what went wrong
    if (report) setReport(report);
    setDir(1);
    setStep((s) => (s === 2 ? 3 : s));
  };

  useEffect(() => {
    if (!seeded && storefront) { setForm({ ...mergeConfig(storefront), ...edits }); setSeeded(true); }
  }, [storefront, seeded, edits]);
  useEffect(() => { if (!report && src.data?.report) setReport(src.data.report); }, [src.data, report]);

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setEdits((e) => ({ ...e, ...patch })); };
  useEffect(() => {
    if (step === STEPS.length - 1) dropDraft(); // saved: nothing left to keep
    else writeDraft({ email: user?.email, step, edits, waInput });
  }, [step, edits, waInput, user?.email]);
  // Leaving the wizard inside the app (skip, dashboard, sign out) unmounts it: forget the answers. A redirect
  // or a reload does not unmount, so they are still there on the way back.
  useEffect(() => dropDraft, []);
  const go = (n) => { setDir(n > step ? 1 : -1); setStep(n); };

  const validate = async (advance) => {
    setValidating(true);
    try {
      const r = await api.validateSource();
      setReport(r);
      refreshInfo().catch(() => {});
      if (advance) go(4);
    } catch (e) {
      toast.error(errMsg(e));
    } finally { setValidating(false); }
  };

  const finish = async () => {
    if (canChat && wa.error) { setWaErr(wa.error); return; }
    let { orderModes } = form;
    if (canChat && wa.number) {
      const { chat } = orderModes;
      // a half-filled Telegram setting would make the server reject the whole save
      const telegram = chat.telegram.username ? chat.telegram : { ...chat.telegram, enabled: false };
      orderModes = { ...orderModes, chat: { ...chat, enabled: true, whatsapp: { enabled: true, number: wa.number }, telegram } };
    }
    setSaving(true);
    setSaveError("");
    try {
      const res = await api.saveStorefront({ ...form, orderModes, onboarded: true });
      const merged = mergeConfig(res);
      const { chat } = merged.orderModes;
      setForm(merged);
      setWaInput(null);
      setWaSaved(chat.enabled && chat.whatsapp.enabled ? chat.whatsapp.number : "");
      setStorefront(merged);
      go(6);
    } catch (e) {
      setSaveError(errMsg(e));
    } finally { setSaving(false); }
  };

  const skip = () => {
    try { sessionStorage.setItem("looq.onboardingPrompted", "1"); } catch { /* blocked */ }
    navigate("/", { replace: true });
  };

  const next = () => {
    if (step === 0) {
      if (!form.storeName.trim()) { setNameErr("Give your store a name"); return; }
      setNameErr("");
    }
    if (step === 2 && !connected) return;
    if (step === 3) { validate(true); return; }
    if (step === 5) { finish(); return; }
    go(step + 1);
  };

  const blocked = step === 4 && report && !report.live;
  const warn = step === 4 && report?.live && (report.issues?.length || 0) > 0;
  const last = step === 6;
  const unconnected = step === 2 && !connected;
  // The connect step has its own <form> (SourceConnect). Forms can't nest: its submit would also press the wizard's Continue.
  const Panel = step === 2 ? motion.div : motion.form;

  const primaryLabel = step === 3 ? (mapState === "needs_mapping" || mapState === "needs_remap" ? "Skip for now & validate" : "Validate & continue") : step === 4 ? (warn ? "Continue anyway" : "Continue") : step === 5 ? "Finish setup" : "Continue";
  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <div className="relative flex min-h-dvh flex-col bg-tile/50">
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-accent-soft blur-3xl" />
      <header className="relative z-10 flex items-center justify-between px-4 py-4 sm:px-8">
        <Brand />
        {!last && <Button variant="ghost" size="sm" onClick={skip}>Skip for now</Button>}
      </header>

      <div className="relative z-10 mx-auto w-full max-w-2xl px-4 sm:px-8">
        <div className="h-1.5 overflow-hidden rounded-pill bg-border" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label="Setup progress">
          <motion.div className="h-full rounded-pill bg-ink" initial={false} animate={{ width: `${progress}%` }} transition={{ duration: reduced ? 0 : 0.5, ease: EASE }} />
        </div>
        <ol className="mt-3 flex justify-between text-caption">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? "step" : undefined} className={`${i === step ? "font-semibold text-ink" : i < step ? "text-ink-muted" : "text-ink-muted/60"} ${i === step ? "" : "hidden sm:block"}`}>{i + 1}. {s}</li>
          ))}
        </ol>
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pb-6 pt-6 sm:px-8">
        <div className="flex flex-1 flex-col rounded-sheet border border-border bg-surface p-5 shadow-float sm:p-8">
          <div className="flex-1">
            <AnimatePresence mode="wait" initial={false} custom={dir}>
              <Panel
                key={step}
                custom={dir}
                onSubmit={step === 2 ? undefined : (e) => { e.preventDefault(); if (!last) next(); }}
                variants={{
                  enter: (d) => ({ opacity: 0, x: reduced ? 0 : d * 36 }),
                  center: { opacity: 1, x: 0 },
                  exit: (d) => ({ opacity: 0, x: reduced ? 0 : d * -36 }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: reduced ? 0 : 0.28, ease: EASE }}
              >
                {step === 0 && (
                  <>
                    <StepHead eyebrow="Step 1" title="What's your store called?" text="This shows in the header, the footer and on order emails." />
                    <div className="flex flex-col gap-4">
                      <Input label="Store name" value={form.storeName} onChange={(e) => { set({ storeName: e.target.value }); setNameErr(""); }} maxLength={60} autoFocus data-autofocus error={nameErr} />
                      <Input label="Tagline" hint="One short line under your name (optional)" value={form.tagline} onChange={(e) => set({ tagline: e.target.value })} maxLength={120} />
                    </div>
                  </>
                )}

                {step === 1 && (
                  <>
                    <StepHead eyebrow="Step 2" title="Add your logo" text="Paste a link or upload an image. You can skip this and add it later." />
                    <LogoField value={form.logoUrl} onChange={(v) => set({ logoUrl: v })} />
                  </>
                )}

                {step === 2 && (
                  <>
                    <StepHead eyebrow="Step 3" title="Connect your data" text="Tell us where your products live. You don't host anything — we read it for you." />
                    {src.loading && !src.data && !live ? (
                      <div role="status" aria-label="Loading" className="flex flex-col gap-3"><SkeletonBlock className="h-10 w-64" rounded="rounded-pill" /><SkeletonBlock className="h-32 w-full" rounded="rounded-card" /></div>
                    ) : (
                      <div className="flex flex-col gap-5">
                        <div className="flex flex-col gap-3 rounded-card border border-border p-4">
                          <div className="flex flex-wrap items-center gap-2"><span className="text-label text-ink-muted">Connected now</span><SourceBadge info={live} interactive={false} /></div>
                          <CapabilityChips capabilities={live?.capabilities} />
                          <ConnectionDetails connection={src.data?.connection} />
                        </div>
                        <SourceConnect currentKind={live?.source} connection={src.data?.connection} submitLabel="Connect & check"
                          onConnected={onConnected} onChanged={() => { setLinked(null); refreshInfo().catch(() => {}); src.reload(); }} />
                        {SOURCES[live?.source]?.explain?.[0] && (
                          <div className="flex items-start gap-2 rounded-card bg-tile px-4 py-3 text-body text-ink"><ShieldCheck size={20} className="mt-0.5 shrink-0" aria-hidden="true" /><p>{SOURCES[live.source].explain[0]}</p></div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {step === 3 && (
                  <>
                    <StepHead eyebrow="Step 4" title="Map your columns" text="Your sheet can keep its own column names. Tell us which one is the price, the title and so on." />
                    <MapColumnsStep onState={setMapState} />
                  </>
                )}

                {step === 4 && (
                  <>
                    <StepHead eyebrow="Step 5" title="Checking your data" text="We read your source and make sure the columns we need are there." />
                    {validating && !report ? (
                      <div role="status" aria-label="Validating" className="h-40 animate-pulse rounded-card bg-tile" />
                    ) : (
                      <ValidationReport report={report} onRevalidate={() => validate(false)} revalidating={validating} collapsible={false} title="Validation report" />
                    )}
                    {blocked && <Notice tone="error" className="mt-4" title="Fix the missing columns first">Go back and map the required columns (or add the missing headers to your {live?.label || "source"}), then press “Re-validate”. Your store can't go live without them.</Notice>}
                    {warn && <Notice tone="warning" className="mt-4" title="A few things to look at">Your store works, but some rows have issues. You can fix them later from the Source page.</Notice>}
                  </>
                )}

                {step === 5 && (
                  <>
                    <StepHead eyebrow="Step 6" title={canChat ? "Where should orders go?" : "Footer basics"} text={canChat ? "Then add the ways shoppers can reach you. Those footer details are all optional." : "Shoppers look here for ways to reach you. Everything is optional."} />
                    <div className="flex flex-col gap-6">
                      {canChat && (
                        <Input label="Which WhatsApp number should get your orders?" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210"
                          value={waText} onChange={(e) => { setWaInput(e.target.value); setWaErr(""); }} error={waErr}
                          hint={wa.number ? `Orders will go to ${prettyWhatsapp(wa.number)}.` : "10-digit mobile number — we add +91. Outside India, start with + and your country code. Leave empty to skip WhatsApp orders."} />
                      )}
                      <ContactFields contact={form.contact} onChange={(contact) => set({ contact })} />
                      <div>
                        <h2 className="mb-2 text-label font-semibold text-ink">Social links</h2>
                        <SocialFields social={form.social} onChange={(social) => set({ social })} />
                      </div>
                      <Input label="Copyright line" placeholder={`© ${new Date().getFullYear()} ${form.storeName}`} value={form.footer.copyright} onChange={(e) => set({ footer: { ...form.footer, copyright: e.target.value } })} />
                      <NewsletterSwitch checked={form.footer.newsletter} onChange={(v) => set({ footer: { ...form.footer, newsletter: v } })} />
                      {saveError && <Notice tone="error" title="Couldn't save your setup">{saveError}</Notice>}
                    </div>
                  </>
                )}

                {step === 6 && (
                  <div className="py-6 text-center">
                    <DoneMark />
                    <h1 className="mt-4 text-display text-ink">You're all set</h1>
                    <p className="mx-auto mt-2 max-w-sm text-body text-ink-muted">{form.storeName} is configured. You can change any of this later under Storefront and Source.</p>
                    {canChat && (
                      <p className="mx-auto mt-2 max-w-sm text-body text-ink">{waSaved ? `Shoppers can send their order to your WhatsApp, ${prettyWhatsapp(waSaved)}.` : "WhatsApp ordering is off, so orders won't reach your WhatsApp. You can turn it on under Settings → Orders."}</p>
                    )}
                    <Button size="lg" className="mt-6" icon={ArrowRight} onClick={() => navigate("/", { replace: true })}>Go to dashboard</Button>
                  </div>
                )}
              </Panel>
            </AnimatePresence>
          </div>

          {!last && (
            <div className="mt-8 flex items-center justify-between gap-3 border-t border-border pt-5">
              <Button variant="ghost" icon={ArrowLeft} onClick={() => go(step - 1)} disabled={step === 0 || saving || validating}>Back</Button>
              <Button type="button" size="lg" loading={saving || (validating && step === 3)} disabled={unconnected || blocked || (step === 4 && !report)} disabledReason={unconnected ? "Connect your products above first" : blocked ? "Add the missing columns, then re-validate" : undefined} onClick={next}>
                {primaryLabel}
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
