import { useEffect, useRef, useState } from "react";
import { ArrowSquareOut, GoogleLogo, PlugsConnected, ShieldCheck, Table } from "@phosphor-icons/react";
import { Button, Chip, Input, SkeletonBlock, toast } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { SOURCES, SOURCE_ORDER } from "../lib/sources";
import { errMsg, isHttpsUrl } from "../lib/util";
import { pickSpreadsheet } from "../lib/googlePicker";
import { CopyButton, Notice } from "./common";
import { ConfirmButton } from "./integrations/Parts";

const SHEET_RE = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]+/i;
const KIND_FROM_INFO = { gsheet: "gsheet", excel: "excel", csv: "csv", medusa: "medusa" };

const GOOGLE_REASONS = {
  cancelled: "Google sign-in was cancelled. Nothing was connected.",
  scope_missing: "Google needs the “See, edit, create and delete only the specific Google Drive files you use with this app” box ticked, otherwise we can't open the sheet you pick. Try again and leave it ticked.",
  no_refresh_token: "Google didn't give us lasting access. Please try again and accept every permission shown.",
  not_allowed: "Only an admin of this store can connect a Google account.",
  not_configured: "Connecting a Google account isn't set up on this server yet. Share the sheet with our robot email instead.",
};
const googleReason = (r) => GOOGLE_REASONS[r] || "We couldn't connect your Google account. Please try again, or share the sheet with our robot email instead.";

/** `?google=connected|error&reason=` on return from Google's consent screen. Read once and removed from the address bar. */
function takeGoogleReturn() {
  if (typeof window === "undefined") return null;
  const u = new URL(window.location.href);
  const g = u.searchParams.get("google");
  if (g !== "connected" && g !== "error") return null;
  const reason = u.searchParams.get("reason") || "";
  u.searchParams.delete("google");
  u.searchParams.delete("reason");
  window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
  return { status: g, reason };
}

/** Option (a): the owner's own Google account + Google's file picker. We only ever see the one sheet they pick (drive.file). */
function GoogleConnectCard({ gs, auth, sheetUrl, connecting, picking, disconnecting, onConnect, onPick, onDisconnect }) {
  const usingGoogleSheet = auth === "oauth" && !!sheetUrl;
  return (
    <div className="rounded-card border-2 border-accent bg-accent-soft/40 p-5">
      <p className="flex items-center gap-2 text-[1.0625rem] font-semibold text-ink"><GoogleLogo size={22} weight="bold" aria-hidden="true" /> Connect with Google <span className="rounded-pill bg-accent px-2 py-0.5 text-caption font-semibold text-ink">Recommended</span></p>
      {gs.needsReconnect && !gs.connected && (
        <Notice tone="warning" title="Your Google account is disconnected" className="mt-3">We can't read your sheet until you reconnect. Connect again and pick the same sheet.</Notice>
      )}
      {!gs.connected ? (
        <>
          <p className="mt-1.5 text-body text-ink">Sign in with Google and pick your sheet from a list. Nothing to copy, nothing to paste. We can open <strong>only the sheet you pick</strong> — nothing else in your Drive.</p>
          <div className="mt-4"><Button type="button" size="lg" icon={GoogleLogo} loading={connecting} onClick={onConnect}>{gs.needsReconnect ? "Reconnect Google Sheet" : "Connect Google Sheet"}</Button></div>
        </>
      ) : (
        <>
          <p className="mt-1 text-body text-ink">Connected as <strong className="break-all">{gs.googleEmail || "your Google account"}</strong></p>
          {usingGoogleSheet && (
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-body text-ink-muted"><Table size={16} aria-hidden="true" /> Using your Google Sheet <a href={sheetUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-ink underline underline-offset-2">Open <ArrowSquareOut size={14} aria-hidden="true" /></a></p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button type="button" variant={usingGoogleSheet ? "secondary" : "primary"} icon={Table} loading={picking} onClick={onPick}>{usingGoogleSheet ? "Change sheet" : "Choose your sheet"}</Button>
            <ConfirmButton label="Disconnect" confirmLabel="Yes, disconnect" busy={disconnecting} onConfirm={onDisconnect} />
          </div>
          <p className="mt-2 text-caption text-ink-muted">Disconnecting also hides the product photos you uploaded to this Google account.</p>
        </>
      )}
    </div>
  );
}

/**
 * "Connect your data" form: pick a source, give us a link (or Medusa URL + publishable key), we store it and read it.
 * PUT /api/admin/source/config { kind, sheetUrl?, fileUrl?, medusa?, productsTab? } then POST /api/admin/source/validate.
 */
const LOCALHOST = /^http:\/\/localhost(:\d+)?(\/|$)/i;

export default function SourceConnect({ currentKind, connection, onConnected, onChanged, compact = false, submitLabel = "Connect & check" }) {
  const [state, setState] = useState("loading"); // loading | ready | unsupported
  const [kind, setKind] = useState(KIND_FROM_INFO[currentKind] || "gsheet");
  const [f, setF] = useState({ sheetUrl: "", fileUrl: "", productsTab: "", baseUrl: "", publishableKey: "" });
  const [svc, setSvc] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [gs, setGs] = useState({ pickerAvailable: false, connected: false, googleEmail: "", needsReconnect: false });
  // The paste-a-link path is the fallback, not the headline: it stays folded away while the
  // Google picker is available. Opened on demand, or automatically when there is no picker.
  const [showLink, setShowLink] = useState(false);
  const [auth, setAuth] = useState("service_account");
  const [connecting, setConnecting] = useState(false);
  const [picking, setPicking] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const mounted = useRef(true);
  const returned = useRef(false);
  const set = (p) => { setF((s) => ({ ...s, ...p })); setErrors({}); setNote(""); };

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([api.sourceConfig(), api.googleSheetsStatus()])
      .then(([cr, gr]) => {
        if (!alive) return;
        if (gr.status === "fulfilled" && gr.value) setGs((g) => ({ ...g, ...gr.value }));
        if (cr.status === "rejected") throw cr.reason;
        const c = cr.value;
        const cfg = c?.config || c || {};
        setAuth(cfg.auth || "service_account");
        if (cfg.kind && SOURCE_ORDER.includes(cfg.kind) && !returned.current) setKind(cfg.kind);
        setF({ sheetUrl: cfg.sheetUrl || "", fileUrl: cfg.fileUrl || "", productsTab: cfg.productsTab || "", baseUrl: cfg.medusa?.baseUrl || "", publishableKey: cfg.medusa?.publishableKey || "" });
        setSvc(cfg.serviceAccountEmail || "");
        setState("ready");
      })
      .catch((e) => { if (alive) setState(e?.status === 404 || e?.status === 405 || e?.status === 501 ? "unsupported" : "ready"); });
    return () => { alive = false; };
  }, []);
  const svcEmail = svc || gs.serviceAccountEmail || connection?.serviceAccountEmail || connection?.["Service account"] || "";

  /**
   * After a source was saved (link or Google pick): read it once and tell the parent how it went.
   * `onConnected(report, kind, error)`: `error` is set when the source was saved but could not be read.
   */
  const finish = async (k) => {
    try {
      const report = await api.validateSource();
      // the server answers 200 even when it could not open the source: the failure is inside the report
      const failed = report?.issues?.find((i) => i.code === "source_error");
      if (failed) {
        setNote(`Saved, but we couldn't read it: ${failed.message}`);
        onConnected?.(report, k, new Error(failed.message));
        return;
      }
      toast.success("Connected — we read your data.");
      onConnected?.(report, k);
    } catch (err) {
      if (err.status === 404 || err.status === 405 || err.status === 501) { setNote("Saved. Checking your data isn't available on this server yet."); onConnected?.(null, k); }
      else { setNote(`Saved, but we couldn't read it: ${errMsg(err)}`); onConnected?.(null, k, err); }
    }
  };
  const refreshGoogle = () => api.googleSheetsStatus().then((v) => { if (mounted.current && v) setGs((g) => ({ ...g, ...v })); }).catch(() => {});

  const connectGoogle = async () => {
    setConnecting(true);
    setNote("");
    try {
      const { url } = await api.googleSheetsConnect(window.location.pathname);
      window.location.assign(url);
    } catch (err) {
      setConnecting(false);
      setNote(err.status === 503 ? "Connecting a Google account isn't set up on this server yet. Share the sheet with our robot email instead." : errMsg(err));
    }
  };
  const chooseSheet = async () => {
    setPicking(true);
    setNote("");
    try {
      const cfg = await api.googleSheetsPicker();
      const doc = await pickSpreadsheet(cfg);
      if (!doc) return;
      await api.googleSheetsSelect(doc.id, doc.name);
      if (!mounted.current) return;
      setAuth("oauth");
      setF((s) => ({ ...s, sheetUrl: `https://docs.google.com/spreadsheets/d/${doc.id}/edit` }));
      refreshGoogle();
      await finish("gsheet");
    } catch (err) {
      if (!mounted.current) return;
      if (err.code === "google_reconnect_required" || err.code === "google_not_connected") { setGs((g) => ({ ...g, connected: false, needsReconnect: true })); setNote("Your Google connection expired. Press “Reconnect Google Sheet” and pick your sheet again."); }
      else if (err.code === "sheet_in_use") setNote("That Google Sheet is already connected to another store.");
      else setNote(errMsg(err));
    } finally { if (mounted.current) setPicking(false); }
  };
  const disconnectGoogle = async () => {
    setDisconnecting(true);
    try {
      const r = await api.googleSheetsDisconnect();
      toast.success("Google account disconnected");
      if (mounted.current) setGs((g) => ({ ...g, connected: false, googleEmail: "", needsReconnect: !!r?.needsReconnect }));
      onChanged?.();
    } catch (err) { toast.error(errMsg(err)); }
    finally { if (mounted.current) setDisconnecting(false); }
  };

  // back from Google's consent screen: ?google=connected opens the file picker straight away
  useEffect(() => {
    if (returned.current) return;
    const r = takeGoogleReturn();
    if (!r) return;
    returned.current = true;
    setKind("gsheet");
    if (r.status === "error") setNote(googleReason(r.reason));
    else { toast.success("Google account connected — now pick your sheet."); chooseSheet(); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e?.preventDefault();
    e?.stopPropagation(); // never submit a surrounding form: the parent decides what happens next, from onConnected
    const er = {};
    if (kind === "gsheet" && !SHEET_RE.test(f.sheetUrl.trim())) er.sheetUrl = "Paste the full link of your Google Sheet (docs.google.com/spreadsheets/d/…).";
    // http://localhost is allowed for the same reason it is for Medusa below: the API accepts it in
    // development, so without this a file source cannot be connected from this admin while developing.
    if ((kind === "excel" || kind === "csv") && !isHttpsUrl(f.fileUrl) && !LOCALHOST.test(f.fileUrl.trim())) er.fileUrl = "Paste a direct link to your file starting with https://";
    if (kind === "medusa") {
      if (!isHttpsUrl(f.baseUrl) && !LOCALHOST.test(f.baseUrl.trim())) er.baseUrl = "Enter your Medusa address, e.g. https://shop.example.com";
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
    try { await finish(kind); } finally { setBusy(false); }
  };

  if (state === "loading") return <div role="status" aria-label="Loading" className="flex flex-col gap-3"><SkeletonBlock className="h-9 w-72" rounded="rounded-pill" /><SkeletonBlock className="h-28 w-full" rounded="rounded-card" /></div>;
  const doc = SOURCES[kind];
  // Fold the paste-a-link path away only when there is a working Google picker to use instead,
  // and the owner has not asked for it. Without a picker it is the only way in, so it stays open.
  const linkFolded = kind === "gsheet" && gs.pickerAvailable && !showLink;
  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {state === "unsupported" && <Notice tone="info" title="Connecting from here isn't enabled yet">You can still fill this in, but this server may not accept it yet.</Notice>}
      <div className="no-scrollbar flex gap-2 overflow-x-auto py-0.5" role="group" aria-label="Source type">
        {SOURCE_ORDER.map((k) => <Chip key={k} label={SOURCES[k].name} selected={kind === k} onClick={() => { setKind(k); setErrors({}); setNote(""); }} />)}
      </div>
      <p className="text-body text-ink-muted">{doc.short}</p>
      {!compact && doc.steps.length > 0 && !(kind === "gsheet" && gs.pickerAvailable) && <ol className="list-decimal pl-5 text-body text-ink marker:text-ink-muted">{doc.steps.map((s) => <li key={s} className="py-0.5">{s}</li>)}</ol>}

      {kind === "gsheet" && (
        <>
          {gs.pickerAvailable && (
            <GoogleConnectCard gs={gs} auth={auth} sheetUrl={f.sheetUrl} connecting={connecting} picking={picking} disconnecting={disconnecting} onConnect={connectGoogle} onPick={chooseSheet} onDisconnect={disconnectGoogle} />
          )}
          {!gs.pickerAvailable && gs.needsReconnect && (
            <Notice tone="warning" title="This sheet was connected with a Google account">That connection isn't available any more. Share the sheet with our robot email below and paste its link to reconnect.</Notice>
          )}
          {linkFolded && (
            <button type="button" onClick={() => setShowLink(true)}
              className="self-start text-body text-ink-muted underline underline-offset-2 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ink">
              Rather not sign in with Google? Share the sheet and paste its link instead
            </button>
          )}
          {!linkFolded && (<>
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
          </>)}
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
      {!linkFolded && <div><Button type="submit" icon={PlugsConnected} loading={busy} variant={kind === "gsheet" && gs.pickerAvailable ? "secondary" : "primary"}>{kind === "demo" ? "Use the demo catalogue" : kind === "gsheet" && gs.pickerAvailable ? "Connect with link" : submitLabel}</Button></div>}
    </form>
  );
}
