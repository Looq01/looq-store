import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowCounterClockwise, ClockCounterClockwise, FloppyDisk, MagicWand, ArrowsClockwise } from "@phosphor-icons/react";
import { Button, Dialog, SkeletonBlock, toast } from "@looq-store/shared/ui";
import { api, listOf } from "../lib/api";
import { useAdmin } from "../lib/context";
import { assignHeader, autoMap, draftFromMap, draftFromSuggestions, emptyDraft, liveIssues, missingRequired, setColumnUse, suggestMapping } from "../lib/mapping";
import { errMsg, fmtDateTime, stable, useUnsavedGuard } from "../lib/util";
import { Card, ErrorState, Notice, PageHeader } from "../components/common";
import { FieldTable, HistoryDrawer, IssuesPanel, MissingRequired, PreviewPanel, StatusBanner, UnusedColumns } from "../components/mapping/Parts";
import { mappingReducers } from "../assistant/reducers";
import { useAssistantApplier, useAssistantContext } from "../assistant";

const body = (d) => ({ mappings: d.mappings, custom: d.custom, ignored: d.ignored });
const noop = () => {};

export default function Mapping() {
  const { info, tenant, refreshInfo } = useAdmin();
  const [status, setStatus] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [draft, setDraft] = useState(null);
  const [baseline, setBaseline] = useState("");
  const [highlight, setHighlight] = useState("");
  const [saving, setSaving] = useState(false);
  const [okFlag, setOkFlag] = useState(false);
  const [checking, setChecking] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [history, setHistory] = useState({ open: false, loading: false, items: null, error: null });
  const [rowsDlg, setRowsDlg] = useState(null);
  const [preview, setPreview] = useState({ items: null, issues: null, report: null, loading: false, error: null });
  const hlTimer = useRef(0);

  /* ---- load ---- */
  const adopt = useCallback((s, keepDraft = false) => {
    setStatus(s);
    const saved = s.mapping ? draftFromMap(s.mapping) : null;
    setBaseline(stable(saved || emptyDraft()));
    if (!keepDraft) {
      // saved mapping if there is one; otherwise our best guesses (computed in the browser, the server stays the source of truth)
      const sug = s.headers?.length ? suggestMapping(s.headers, s.sampleRows || []) : s.suggestions;
      setDraft(saved || draftFromSuggestions(sug));
    }
  }, []);
  const load = useCallback(() => {
    setLoadError(null);
    api.mapping().then((s) => adopt(s)).catch(setLoadError);
  }, [adopt]);
  useEffect(() => { load(); }, [load]);

  const dirty = !!draft && stable(draft) !== baseline;
  useUnsavedGuard(dirty, "You have unsaved mapping changes. Leave without saving?");

  const headers = status?.headers || [];
  const sug = useMemo(() => (status ? suggestMapping(headers, status.sampleRows || []) : null), [status, headers]);
  const sugForUi = useMemo(() => (status && sug ? { ...status.suggestions, ...sug } : null), [status, sug]);
  const uiStatus = useMemo(() => (status ? { ...status, suggestions: sugForUi } : null), [status, sugForUi]);

  /* ---- live preview of the unsaved draft (debounced) ---- */
  const draftKey = draft ? stable(body(draft)) : "";
  useEffect(() => {
    if (!status || status.state === "unsupported" || !dirty) { setPreview({ items: null, issues: null, report: null, loading: false, error: null }); return undefined; }
    const ctl = new AbortController();
    setPreview((p) => ({ ...p, loading: true, error: null }));
    const t = setTimeout(() => {
      api.previewMapping(body(draft), ctl.signal)
        .then((r) => setPreview({ items: r?.preview ?? r?.items ?? (Array.isArray(r) ? r : null), issues: Array.isArray(r?.issues) ? r.issues : null, report: r?.report || null, loading: false, error: null }))
        .catch((e) => { if (e?.name !== "AbortError") setPreview((p) => ({ ...p, loading: false, error: e })); });
    }, 600);
    return () => { clearTimeout(t); ctl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, dirty, status?.checkedAt]);

  const previewItems = dirty && preview.items ? preview.items : status?.preview || [];
  const serverIssues = dirty && preview.issues ? preview.issues : status?.issues || [];
  const issues = useMemo(() => (uiStatus && draft ? liveIssues(uiStatus, draft, serverIssues) : []), [uiStatus, draft, serverIssues]);
  const missing = useMemo(() => (draft ? missingRequired(draft) : []), [draft]);

  /* ---- edits ---- */
  const update = useCallback((fn) => setDraft((d) => fn(d)), []);
  const focusField = useCallback((key) => {
    const row = document.getElementById(`field-${key}`);
    row?.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    setHighlight(key);
    clearTimeout(hlTimer.current);
    hlTimer.current = setTimeout(() => setHighlight(""), 2200);
    setTimeout(() => document.getElementById(`map-sel-${key}`)?.focus({ preventScroll: true }), 350);
  }, []);
  useEffect(() => () => clearTimeout(hlTimer.current), []);

  const fix = (i) => {
    const f = i.fix;
    if (!f) return;
    if (f.action === "map_field") {
      if (f.header && f.suggested) { update((d) => assignHeader(d, f.field, f.header)); toast.success(`Mapped to “${f.header}”`); }
      focusField(f.field);
    } else if (f.action === "keep_as_attribute" && f.header) { update((d) => setColumnUse(d, f.header, "keep")); toast.success(`“${f.header}” will be kept as a custom attribute`); }
    else if (f.action === "ignore_column" && f.header) { update((d) => setColumnUse(d, f.header, "ignore")); toast.info(`“${f.header}” will be ignored`); }
    else if (f.action === "open_rows") setRowsDlg({ rows: f.rows || [], message: i.message });
  };

  const doAutoMap = () => {
    const next = autoMap(draft, sug);
    if (stable(next) === stable(draft)) { toast.info("Nothing more to map automatically."); return; }
    setDraft(next);
    toast.success("Filled in our best guesses — check the highlighted matches.");
  };

  /* ---- actions ---- */
  const check = async () => {
    setChecking(true);
    try {
      const s = await api.checkMapping();
      adopt(s, dirty);
      refreshInfo().catch(noop);
      toast[s.issues?.some((i) => i.severity === "error") ? "warning" : "success"](s.issues?.length ? `Sheet re-read — ${s.issues.length} thing${s.issues.length === 1 ? "" : "s"} to look at` : "Sheet re-read — no issues");
    } catch (e) { toast.error(errMsg(e)); } finally { setChecking(false); }
  };

  const save = async () => {
    setSaving(true);
    try {
      const s = await api.saveMapping(body(draft));
      adopt(s);
      setConfirm(false);
      setOkFlag(true);
      refreshInfo().catch(noop);
      toast.success(`Mapping saved — version ${s.mapping?.version ?? "?"}`);
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };

  const openHistory = () => {
    setHistory({ open: true, loading: true, items: null, error: null });
    api.mappingHistory().then((r) => setHistory({ open: true, loading: false, items: listOf(r, "items"), error: null })).catch((e) => setHistory({ open: true, loading: false, items: null, error: e }));
  };

  /* ---- AI assistant: what it sees + how its ops apply to THIS draft ---- */
  useAssistantContext(status && draft && status.state !== "unsupported" ? {
    entityType: "mapping",
    label: status.sheet,
    entity: {
      state: status.state, sheet: status.sheet, headers, sampleRows: (status.sampleRows || []).slice(0, 3),
      suggestions: (sug?.suggestions || []).filter((s) => s.header).map((s) => ({ field: s.field, header: s.header, confidence: s.confidence })),
      missingRequired: missing, issues: issues.slice(0, 10).map((i) => ({ code: i.code, severity: i.severity, message: i.message })),
    },
    draft: body(draft),
  } : null, 5);
  const reducers = useMemo(() => mappingReducers(headers), [headers]);
  useAssistantApplier("mapping", status && draft && status.state !== "unsupported" ? { draft, setDraft, reducers } : null, 5);

  /* ---- render ---- */
  if (loadError && !status) {
    const na = loadError.status === 404 || loadError.status === 405 || loadError.status === 501;
    return (<><PageHeader title="Map columns" /><Card><ErrorState error={na ? { message: "Column mapping isn't available on this server yet." } : loadError} onRetry={na ? undefined : load} title="Couldn't load your columns" /></Card></>);
  }
  if (!status || !draft) {
    return (
      <div role="status" aria-label="Loading" className="flex flex-col gap-4">
        <SkeletonBlock className="h-9 w-56" rounded="rounded-pill" /><SkeletonBlock className="h-20 w-full" rounded="rounded-card" /><SkeletonBlock className="h-96 w-full" rounded="rounded-card" />
      </div>
    );
  }
  if (status.state === "unsupported") {
    return (<><PageHeader title="Map columns" description="Match your sheet's column names to our product fields." /><StatusBanner status={status} info={info} tenant={tenant} /></>);
  }

  const version = status.mapping?.version;
  return (
    <>
      <PageHeader
        title="Map columns"
        description={`Tell us which column of ${status.sheet ? `“${status.sheet}”` : "your sheet"} holds what. Keep your own column names — we never change your sheet.`}
        actions={<Link to="/source" className="text-label text-ink underline-offset-4 hover:underline">Back to Source</Link>}
      />

      <div className="sticky top-16 z-20 -mx-4 mb-5 border-b border-border bg-surface/90 px-4 py-2.5 backdrop-blur lg:-mx-8 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-label text-ink-muted" aria-live="polite">
            <span className={`h-2 w-2 rounded-full ${dirty ? "bg-warning" : version ? "bg-success" : "bg-danger"}`} aria-hidden="true" />
            {dirty ? "Unsaved mapping changes" : version ? `Saved · version ${version}` : "Not saved yet"}
            {status.checkedAt && <span className="hidden text-caption sm:inline">· checked {fmtDateTime(status.checkedAt)}</span>}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" icon={ClockCounterClockwise} onClick={openHistory}>History</Button>
            <Button size="sm" variant="secondary" icon={MagicWand} onClick={doAutoMap}>Auto-map suggestions</Button>
            <Button size="sm" variant="secondary" icon={ArrowsClockwise} loading={checking} onClick={check}>Check sheet</Button>
            <Button size="sm" variant="ghost" icon={ArrowCounterClockwise} disabled={!dirty || saving} onClick={() => { setDraft(JSON.parse(baseline)); }}>Discard changes</Button>
            <Button size="sm" icon={FloppyDisk} loading={saving} success={okFlag} onSuccessDone={() => setOkFlag(false)} disabled={!dirty || missing.length > 0} disabledReason={missing.length ? "Map every required field first" : "No changes to save"} onClick={() => setConfirm(true)}>Save mapping</Button>
          </div>
        </div>
      </div>

      <div className="mb-5"><StatusBanner status={status} info={info} tenant={tenant} dirty={dirty} /></div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <MissingRequired keys={missing} onFocus={focusField} />
          <FieldTable status={uiStatus} draft={draft} highlight={highlight} onAssign={(field, header) => update((d) => assignHeader(d, field, header))} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <IssuesPanel issues={issues} onFix={fix} onIgnore={(i) => update((d) => setColumnUse(d, i.fix.header, "ignore"))} loading={dirty && preview.loading} />
          <PreviewPanel items={previewItems} dirty={dirty} loading={preview.loading} error={preview.error} />
          <UnusedColumns status={status} draft={draft} headers={headers} onUse={(h, v) => update((d) => setColumnUse(d, h, v))} />
        </div>
      </div>

      <Dialog open={confirm} onClose={() => !saving && setConfirm(false)} size="md" title={`Save as version ${(version || 0) + 1}?`}
        description="Your store starts using this mapping right away. Your sheet isn't touched — we only read it."
        footer={<><Button variant="ghost" disabled={saving} onClick={() => setConfirm(false)}>Keep editing</Button><Button loading={saving} onClick={save}>Save mapping</Button></>}>
        <ul className="flex flex-col gap-1 text-body text-ink">
          <li>{Object.values(draft.mappings).filter(Boolean).length} fields matched to columns</li>
          <li>{draft.custom.length} column{draft.custom.length === 1 ? "" : "s"} kept as custom attributes · {draft.ignored.length} ignored</li>
          {issues.some((i) => i.severity === "error") && <li className="text-danger">Some rows still have errors and will be skipped (see Issues).</li>}
        </ul>
      </Dialog>

      <Dialog open={!!rowsDlg} onClose={() => setRowsDlg(null)} size="lg" title="Rows to fix in your sheet" description={rowsDlg?.message}
        footer={<><Button variant="ghost" onClick={() => setRowsDlg(null)}>Close</Button><Button variant="secondary" icon={ArrowsClockwise} loading={checking} onClick={() => check().then(() => setRowsDlg(null))}>I fixed them — check sheet</Button></>}>
        <RowsList rows={rowsDlg?.rows || []} report={preview.report || status.report} />
      </Dialog>

      <HistoryDrawer open={history.open} onClose={() => setHistory((h) => ({ ...h, open: false }))} items={history.items} loading={history.loading} error={history.error} currentVersion={version}
        onLoad={(v) => { setDraft(draftFromMap(v)); setHistory((h) => ({ ...h, open: false })); toast.info(`Version ${v.version} loaded into the editor — save to use it.`); }} />
    </>
  );
}

function RowsList({ rows, report }) {
  const list = (report?.issues || []).filter((i) => i.row != null && rows.includes(i.row));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-body text-ink">Row numbers match your sheet (the header is row 1): <strong className="tabular-nums">{rows.length ? rows.join(", ") : "—"}</strong></p>
      {list.length > 0 && (
        <ul className="max-h-64 divide-y divide-border/70 overflow-y-auto rounded-card border border-border">
          {list.slice(0, 100).map((i, n) => <li key={n} className="px-3 py-2 text-body"><span className="font-semibold tabular-nums">Row {i.row}</span>{i.column ? <span className="text-ink-muted"> · {i.column}</span> : null} — {i.message}</li>)}
        </ul>
      )}
      <Notice tone="info">Fix these in your own sheet or file — we never edit it. Then press “Check sheet”.</Notice>
    </div>
  );
}
