import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, ShieldCheck } from "@phosphor-icons/react";
import { Button, Chip, Input, SkeletonBlock, toast } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { SOURCES, SOURCE_ORDER } from "../lib/sources";
import { mergeConfig } from "../lib/storefront";
import { errMsg, useAsync } from "../lib/util";
import { Brand } from "../components/Shell";
import { CodeBlock, Notice } from "../components/common";
import SourceBadge, { CapabilityChips } from "../components/SourceBadge";
import ValidationReport from "../components/ValidationReport";
import { ContactFields, LogoField, NewsletterSwitch, SocialFields } from "../components/StorefrontFields";
import { ConnectionDetails } from "../components/SourceParts";

const STEPS = ["Name", "Logo", "Connect", "Validate", "Footer", "Done"];
const EASE = [0.22, 1, 0.36, 1];

function StepHead({ eyebrow, title, text }) {
  return (
    <div className="mb-6">
      <p className="text-label font-semibold uppercase tracking-widest text-accent">{eyebrow}</p>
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

export default function Onboarding() {
  const { info, storefront, setStorefront, refreshInfo } = useAdmin();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [form, setForm] = useState(() => mergeConfig(storefront));
  const [seeded, setSeeded] = useState(!!storefront);
  const [report, setReport] = useState(null);
  const [validating, setValidating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [snippetKind, setSnippetKind] = useState(null);
  const [nameErr, setNameErr] = useState("");

  const src = useAsync(() => api.source(), []);
  const live = src.data?.info || info;

  useEffect(() => {
    if (!seeded && storefront) { setForm(mergeConfig(storefront)); setSeeded(true); }
  }, [storefront, seeded]);
  useEffect(() => { if (!report && src.data?.report) setReport(src.data.report); }, [src.data, report]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const go = (n) => { setDir(n > step ? 1 : -1); setStep(n); };

  const validate = async (advance) => {
    setValidating(true);
    try {
      const r = await api.validateSource();
      setReport(r);
      refreshInfo().catch(() => {});
      if (advance) go(3);
    } catch (e) {
      toast.error(errMsg(e));
    } finally { setValidating(false); }
  };

  const finish = async () => {
    setSaving(true);
    setSaveError("");
    try {
      const res = await api.saveStorefront({ ...form, onboarded: true });
      setStorefront(mergeConfig(res));
      go(5);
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
    if (step === 2) { validate(true); return; }
    if (step === 4) { finish(); return; }
    go(step + 1);
  };

  const kind = snippetKind || live?.source || "gsheet";
  const doc = SOURCES[kind];
  const blocked = step === 3 && report && !report.live;
  const warn = step === 3 && report?.live && (report.issues?.length || 0) > 0;
  const last = step === 5;

  const primaryLabel = step === 2 ? "Validate & continue" : step === 3 ? (warn ? "Continue anyway" : "Continue") : step === 4 ? "Finish setup" : "Continue";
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
              <motion.form
                key={step}
                custom={dir}
                onSubmit={(e) => { e.preventDefault(); if (!last) next(); }}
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
                    <StepHead eyebrow="Step 3" title="Your data source" text="This is where your products and orders live." />
                    {src.loading && !src.data && !live ? (
                      <div role="status" aria-label="Loading" className="flex flex-col gap-3"><SkeletonBlock className="h-10 w-64" rounded="rounded-pill" /><SkeletonBlock className="h-32 w-full" rounded="rounded-card" /></div>
                    ) : src.error && !live ? (
                      <Notice tone="error" title="Couldn't read the source" action={<Button size="sm" variant="secondary" onClick={src.reload}>Retry</Button>}>{src.error.message}</Notice>
                    ) : (
                      <div className="flex flex-col gap-5">
                        <div className="flex flex-col gap-3 rounded-card border border-border p-4">
                          <SourceBadge info={live} size="lg" interactive={false} className="self-start" />
                          <CapabilityChips capabilities={live?.capabilities} />
                          <ConnectionDetails connection={src.data?.connection} />
                        </div>

                        <div className="flex items-start gap-2 rounded-card bg-tile px-4 py-3 text-body text-ink">
                          <ShieldCheck size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
                          <p>{SOURCES[live?.source]?.explain[0]}</p>
                        </div>

                        <details className="rounded-card border border-border px-4 py-3">
                          <summary className="cursor-pointer select-none text-label font-semibold text-ink">How do I switch to a different source?</summary>
                          <p className="mt-2 text-body text-ink-muted">The source is chosen by the <code className="rounded bg-tile px-1">STORE_SOURCE</code> setting in your server's <code className="rounded bg-tile px-1">.env</code> file — not here — so your credentials never touch the browser. Set it, restart the server, and this page will show the new source.</p>
                          <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto py-0.5" role="group" aria-label="Source type">
                            {SOURCE_ORDER.map((k) => <Chip key={k} label={SOURCES[k].name} selected={kind === k} onClick={() => setSnippetKind(k)} />)}
                          </div>
                          <p className="mt-3 text-body text-ink-muted">{doc.short}</p>
                          <div className="mt-3"><CodeBlock code={doc.env} label={`.env — ${doc.name}`} /></div>
                        </details>
                      </div>
                    )}
                  </>
                )}

                {step === 3 && (
                  <>
                    <StepHead eyebrow="Step 4" title="Checking your data" text="We read your source and make sure the columns we need are there." />
                    {validating && !report ? (
                      <div role="status" aria-label="Validating" className="h-40 animate-pulse rounded-card bg-tile" />
                    ) : (
                      <ValidationReport report={report} onRevalidate={() => validate(false)} revalidating={validating} collapsible={false} title="Validation report" />
                    )}
                    {blocked && <Notice tone="error" className="mt-4" title="Fix the missing columns first">Add the red column headers to your {live?.label || "source"}, then press “Re-validate”. Your store can't go live without them.</Notice>}
                    {warn && <Notice tone="warning" className="mt-4" title="A few things to look at">Your store works, but some rows have issues. You can fix them later from the Source page.</Notice>}
                  </>
                )}

                {step === 4 && (
                  <>
                    <StepHead eyebrow="Step 5" title="Footer basics" text="Shoppers look here for ways to reach you. Everything is optional." />
                    <div className="flex flex-col gap-6">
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

                {step === 5 && (
                  <div className="py-6 text-center">
                    <DoneMark />
                    <h1 className="mt-4 text-display text-ink">You're all set</h1>
                    <p className="mx-auto mt-2 max-w-sm text-body text-ink-muted">{form.storeName} is configured. You can change any of this later under Storefront and Source.</p>
                    <Button size="lg" className="mt-6" icon={ArrowRight} onClick={() => navigate("/", { replace: true })}>Go to dashboard</Button>
                  </div>
                )}
              </motion.form>
            </AnimatePresence>
          </div>

          {!last && (
            <div className="mt-8 flex items-center justify-between gap-3 border-t border-border pt-5">
              <Button variant="ghost" icon={ArrowLeft} onClick={() => go(step - 1)} disabled={step === 0 || saving || validating}>Back</Button>
              <Button type="button" size="lg" loading={saving || (validating && step === 2)} disabled={blocked || (step === 3 && !report)} disabledReason={blocked ? "Add the missing columns, then re-validate" : undefined} onClick={next}>
                {primaryLabel}
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
