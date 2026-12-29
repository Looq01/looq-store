import { useState } from "react";
import { ArrowRight, Columns, DownloadSimple, FileCsv, FileXls, PlugsConnected, ShieldCheck, Table } from "@phosphor-icons/react";
import { Button, SkeletonBlock, toast } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { SOURCES } from "../lib/sources";
import { downloadBlob, errMsg, useAsync } from "../lib/util";
import { Card, Collapsible, ErrorState, Notice, PageHeader } from "../components/common";
import ColumnGuide from "../components/ColumnGuide";
import SourceConnect from "../components/SourceConnect";
import { Link } from "react-router-dom";
import SourceBadge, { CapabilityChips, sourceHealth } from "../components/SourceBadge";
import { CapabilityMatrix, ConnectionDetails } from "../components/SourceParts";
import ValidationReport from "../components/ValidationReport";

export default function Source() {
  const { info, refreshInfo } = useAdmin();
  const q = useAsync(() => api.source(), []);
  const [report, setReport] = useState(null);
  const [validating, setValidating] = useState(false);
  const [dl, setDl] = useState("");
  // back from Google's consent screen (?google=connected|error): open the connect panel so the picker / message shows
  const [returningFromGoogle] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("google"));

  const d = q.data;
  const shownReport = report || d?.report || null;
  const live = d?.info || info;
  const doc = SOURCES[live?.source];
  const health = sourceHealth(live);
  // problems that lose the owner data without any error: surfaced above the fold, not only inside the report
  const reportIssues = shownReport?.issues || [];
  const cutShort = reportIssues.filter((i) => i.code === "rows_truncated" || i.code === "columns_truncated");
  const oversold = reportIssues.filter((i) => i.code === "stock_oversold");

  const revalidate = async () => {
    setValidating(true);
    try {
      const r = await api.validateSource();
      setReport(r);
      refreshInfo().catch(() => {});
      toast[r.live ? (r.issues?.length ? "warning" : "success") : "error"](r.live ? (r.issues?.length ? `Validated with ${r.issues.length} issue(s)` : `All good — ${r.productCount} products ready`) : "Required columns are missing");
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setValidating(false);
    }
  };

  const download = async (format) => {
    setDl(format);
    try {
      const { blob, filename } = await api.template(format);
      downloadBlob(blob, filename || `looq-template.${format}`);
    } catch (e) {
      toast.error(errMsg(e, "Couldn't download the template"));
    } finally {
      setDl("");
    }
  };

  return (
    <>
      <PageHeader title="Data source" description="Where your products and orders live. We read your Google Sheet, file or Medusa for you — you don't host anything." />

      {q.loading && !d ? (
        <div role="status" aria-label="Loading" className="flex flex-col gap-4">
          <SkeletonBlock className="h-40 w-full" rounded="rounded-card" />
          <SkeletonBlock className="h-64 w-full" rounded="rounded-card" />
        </div>
      ) : q.error && !d ? (
        <Card><ErrorState error={q.error} onRetry={q.reload} title="Couldn't load the source" /></Card>
      ) : (
        <div className="flex flex-col gap-6">
          <Card bodyClassName="p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <SourceBadge info={live} size="lg" interactive={false} />
                <p className="mt-3 max-w-xl text-body text-ink-muted">{health.text}. {doc?.short}</p>
              </div>
              <CapabilityChips capabilities={live?.capabilities} className="sm:max-w-[16rem] sm:justify-end" />
            </div>
            {live && !live.catalogLive && (
              <Notice tone="error" title="Catalogue is not live" className="mt-4">Required columns are missing — see the report below for the exact headers to add.</Notice>
            )}
            {cutShort.length > 0 && (
              <Notice tone="warning" title="Part of your data is not in your shop" className="mt-4">
                <ul className="flex flex-col gap-1">{cutShort.map((i) => <li key={i.code}>{i.message}</li>)}</ul>
              </Notice>
            )}
            {oversold.length > 0 && (
              <Notice tone="warning" title="You have sold more than you had in stock" className="mt-4">
                <ul className="flex flex-col gap-1">{oversold.map((i, n) => <li key={n}>{i.message}</li>)}</ul>
              </Notice>
            )}
          </Card>

          {doc && (
            <Card title="How your data is handled" bodyClassName="p-5">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-tile bg-tile text-ink"><ShieldCheck size={20} aria-hidden="true" /></span>
                <ul className="flex list-disc flex-col gap-1.5 pl-4 text-body text-ink marker:text-ink-muted">
                  {doc.explain.map((t) => <li key={t}>{t}</li>)}
                </ul>
              </div>
            </Card>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Connection" description="Non-secret details only. Keys and passwords never reach this page.">
              <ConnectionDetails connection={d?.connection} />
            </Card>
            <Card title="Capabilities">
              <CapabilityMatrix info={live} />
              <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3 text-caption text-ink-muted">
                <div><dt>Currency</dt><dd className="text-body font-semibold text-ink">{live?.currency}</dd></div>
                <div><dt>Payments</dt><dd className="text-body font-semibold uppercase text-ink">{live?.paymentMethods?.join(", ") || "—"}</dd></div>
                <div><dt>Flat shipping</dt><dd className="text-body font-semibold text-ink">{live?.shippingFlat}</dd></div>
                <div><dt>Free shipping over</dt><dd className="text-body font-semibold text-ink">{live?.freeShippingOver}</dd></div>
              </dl>
            </Card>
          </div>

          <ValidationReport report={shownReport} onRevalidate={revalidate} revalidating={validating} title="Last validation" />

          {["gsheet", "excel", "csv"].includes(live?.source) && (
            <Card bodyClassName="p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-tile bg-tile text-ink"><Columns size={22} aria-hidden="true" /></span>
                  <div className="min-w-0">
                    <h2 className="text-[1.0625rem] font-semibold text-ink">Column mapping</h2>
                    <p className="text-body text-ink-muted">Keep your own column names. Match them to our fields, preview the result and fix any row problems — all without touching your sheet.</p>
                  </div>
                </div>
                <Link to="/source/mapping"><Button icon={ArrowRight}>Map columns</Button></Link>
              </div>
            </Card>
          )}

          <Collapsible title="Connect or change your data source" icon={PlugsConnected} defaultOpen={returningFromGoogle}>
            <SourceConnect currentKind={live?.source} connection={d?.connection} compact submitLabel="Save & re-check" onConnected={(r) => { if (r) setReport(r); refreshInfo().catch(() => {}); q.reload(); }} onChanged={() => { refreshInfo().catch(() => {}); q.reload(); }} />
          </Collapsible>

          <Collapsible title="Column guide" icon={Table}><ColumnGuide /></Collapsible>

          <Card title="Standard template" description="Our product columns — same layout every store uses. Start from this and keep your own extra columns if you like.">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="secondary" icon={FileCsv} loading={dl === "csv"} onClick={() => download("csv")}>Download CSV template</Button>
              <Button variant="secondary" icon={FileXls} loading={dl === "xlsx"} onClick={() => download("xlsx")}>Download Excel template</Button>
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-caption text-ink-muted"><DownloadSimple size={14} aria-hidden="true" /> Includes the header row plus two example products.</p>
          </Card>
        </div>
      )}
    </>
  );
}
