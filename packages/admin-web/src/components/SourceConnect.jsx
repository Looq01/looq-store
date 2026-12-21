import { useEffect, useState } from "react";
import { PlugsConnected, ShieldCheck } from "@phosphor-icons/react";
import { Button, Chip, Input, SkeletonBlock, toast } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { SOURCES, SOURCE_ORDER } from "../lib/sources";
import { errMsg, isHttpsUrl } from "../lib/util";
import { CopyButton, Notice } from "./common";

const SHEET_RE = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]+/i;
const KIND_FROM_INFO = { gsheet: "gsheet", excel: "excel", csv: "csv", medusa: "medusa" };

/**
 * "Connect your data" form: pick a source, give us a link (or Medusa URL + publishable key), we store it and read it.
 * PUT /api/admin/source/config { kind, sheetUrl?, fileUrl?, medusa?, productsTab? } then POST /api/admin/source/validate.
 */
export default function SourceConnect({ currentKind, connection, onConnected, compact = false, submitLabel = "Connect & check" }) {
  const [state, setState] = useState("loading"); // loading | ready | unsupported
  const [kind, setKind] = useState(KIND_FROM_INFO[currentKind] || "gsheet");
  const [f, setF] = useState({ sheetUrl: "", fileUrl: "", productsTab: "", baseUrl: "", publishableKey: "" });
  const [svc, setSvc] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const set = (p) => { setF((s) => ({ ...s, ...p })); setErrors({}); setNote(""); };

  useEffect(() => {
    let alive = true;
    api.sourceConfig()
      .then((c) => {
        if (!alive) return;
        const cfg = c?.config || c || {};
        if (cfg.kind && SOURCE_ORDER.includes(cfg.kind)) setKind(cfg.kind);
        setF({ sheetUrl: cfg.sheetUrl || "", fileUrl: cfg.fileUrl || "", productsTab: cfg.productsTab || "", baseUrl: cfg.medusa?.baseUrl || "", publishableKey: cfg.medusa?.publishableKey || "" });
        setSvc(cfg.serviceAccountEmail || "");
        setState("ready");
      })
      .catch((e) => { if (alive) setState(e?.status === 404 || e?.status === 405 || e?.status === 501 ? "unsupported" : "ready"); });
    return () => { alive = false; };
  }, []);
  const svcEmail = svc || connection?.serviceAccountEmail || connection?.["Service account"] || "";

  const submit = async (e) => {
    e?.preventDefault();
    const er = {};
    if (kind === "gsheet" && !SHEET_RE.test(f.sheetUrl.trim())) er.sheetUrl = "Paste the full link of your Google Sheet (docs.google.com/spreadsheets/d/…).";
    if ((kind === "excel" || kind === "csv") && !isHttpsUrl(f.fileUrl)) er.fileUrl = "Paste a direct link to your file starting with https://";
    if (kind === "medusa") {
      if (!isHttpsUrl(f.baseUrl) && !/^http:\/\/localhost(:\d+)?/i.test(f.baseUrl.trim())) er.baseUrl = "Enter your Medusa address, e.g. https://shop.example.com";
      if (!f.publishableKey.trim()) er.publishableKey = "Enter the publishable API key.";
    }
    setErrors(er);
    if (Object.keys(er).length) return;
    const body = { kind };
    if (kind === "gsheet") { body.sheetUrl = f.sheetUrl.trim(); if (f.productsTab.trim()) body.productsTab = f.productsTab.trim(); }
    if (kind === "excel" || kind === "csv") body.fileUrl = f.fileUrl.trim();
    if (kind === "medusa") body.medusa = { baseUrl: f.baseUrl.trim().replace(/\/+$/, ""), publishableKey: f.publishableKey.trim() };
    setBusy(true);
    setNote("");
    try {
      await api.saveSourceConfig(body);
    } catch (err) {
      setBusy(false);
      if (err.status === 404 || err.status === 405 || err.status === 501) setNote("This server can't connect a source from here yet. Your platform administrator can set it up.");
      else if (err.status === 422 || err.status === 400) setNote(err.message || "Those details were not accepted. Check the link and try again.");
      else toast.error(errMsg(err));
      return;
    }
    try {
      const report = await api.validateSource();
      toast.success("Connected — we read your data.");
      onConnected?.(report, kind);
    } catch (err) {
      if (err.status === 404 || err.status === 405 || err.status === 501) { setNote("Saved. Checking your data isn't available on this server yet."); onConnected?.(null, kind); }
      else { setNote(`Saved, but we couldn't read it: ${errMsg(err)}`); onConnected?.(null, kind, err); }
    } finally { setBusy(false); }
  };

  if (state === "loading") return <div role="status" aria-label="Loading" className="flex flex-col gap-3"><SkeletonBlock className="h-9 w-72" rounded="rounded-pill" /><SkeletonBlock className="h-28 w-full" rounded="rounded-card" /></div>;
  const doc = SOURCES[kind];
  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {state === "unsupported" && <Notice tone="info" title="Connecting from here isn't enabled yet">You can still fill this in, but this server may not accept it yet.</Notice>}
      <div className="no-scrollbar flex gap-2 overflow-x-auto py-0.5" role="group" aria-label="Source type">
        {SOURCE_ORDER.map((k) => <Chip key={k} label={SOURCES[k].name} selected={kind === k} onClick={() => { setKind(k); setErrors({}); setNote(""); }} />)}
      </div>
      <p className="text-body text-ink-muted">{doc.short}</p>
      {!compact && doc.steps.length > 0 && <ol className="list-decimal pl-5 text-body text-ink marker:text-ink-muted">{doc.steps.map((s) => <li key={s} className="py-0.5">{s}</li>)}</ol>}

      {kind === "gsheet" && (
        <>
          <Input label="Google Sheet link" type="url" inputMode="url" placeholder="https://docs.google.com/spreadsheets/d/…" spellCheck={false} value={f.sheetUrl} onChange={(e) => set({ sheetUrl: e.target.value })} error={errors.sheetUrl} />
          <Input label="Products tab name (optional)" placeholder="Products" hint="Leave empty to use the tab called Products (or the first tab)." value={f.productsTab} onChange={(e) => set({ productsTab: e.target.value })} />
          <div className="rounded-card border border-border bg-tile/60 p-4">
            <p className="flex items-center gap-2 text-label font-semibold text-ink"><ShieldCheck size={18} aria-hidden="true" /> Share the sheet with us</p>
            <p className="mt-1 text-body text-ink-muted">In Google Sheets press <strong className="text-ink">Share</strong> and add this email as <strong className="text-ink">Editor</strong>. That's how we read your products and keep orders on their own tabs.</p>
            {svcEmail ? (
              <div className="mt-2 flex flex-wrap items-center gap-2"><code className="min-w-0 break-all rounded bg-surface px-2 py-1 font-mono text-[12.5px] text-ink">{svcEmail}</code><CopyButton text={svcEmail} label="Copy" /></div>
            ) : (
              <p className="mt-2 text-caption text-ink-muted">The service-account email appears here once your platform is configured. Ask your platform administrator if it's missing.</p>
            )}
          </div>
        </>
      )}
      {(kind === "excel" || kind === "csv") && (
        <Input label={kind === "excel" ? "Excel file link (.xlsx)" : "CSV file link (.csv)"} type="url" inputMode="url" placeholder="https://…" spellCheck={false} value={f.fileUrl} onChange={(e) => set({ fileUrl: e.target.value })} error={errors.fileUrl} hint="A direct download link. Google Drive / Dropbox “share” pages need their direct-download form." />
      )}
      {kind === "medusa" && (
        <>
          <Input label="Medusa base URL" type="url" inputMode="url" placeholder="https://shop.example.com" spellCheck={false} value={f.baseUrl} onChange={(e) => set({ baseUrl: e.target.value })} error={errors.baseUrl} />
          <Input label="Publishable API key" placeholder="pk_…" spellCheck={false} autoComplete="off" value={f.publishableKey} onChange={(e) => set({ publishableKey: e.target.value })} error={errors.publishableKey} hint="Publishable keys are public by design. Never paste a secret/admin key here." />
        </>
      )}
      {note && <Notice tone="warning">{note}</Notice>}
      <div><Button type="submit" icon={PlugsConnected} loading={busy}>{kind === "demo" ? "Use the demo catalogue" : submitLabel}</Button></div>
    </form>
  );
}
