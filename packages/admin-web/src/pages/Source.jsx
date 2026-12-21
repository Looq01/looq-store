import { useState } from "react";
import { DownloadSimple, FileCsv, FileXls, ShieldCheck, Table } from "@phosphor-icons/react";
import { Button, SkeletonBlock, toast } from "@looq-store/core/ui";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { SOURCES } from "../lib/sources";
import { downloadBlob, errMsg, useAsync } from "../lib/util";
import { Card, Collapsible, ErrorState, Notice, PageHeader } from "../components/common";
import ColumnGuide from "../components/ColumnGuide";
import SourceBadge, { CapabilityChips, sourceHealth } from "../components/SourceBadge";
import { CapabilityMatrix, ConnectionDetails } from "../components/SourceParts";
import ValidationReport from "../components/ValidationReport";

export default function Source() {
  const { info, refreshInfo } = useAdmin();
  const q = useAsync(() => api.source(), []);
  const [report, setReport] = useState(null);
  const [validating, setValidating] = useState(false);
  const [dl, setDl] = useState("");

  const d = q.data;
  const shownReport = report || d?.report || null;
  const live = d?.info || info;
  const doc = SOURCES[live?.source];
  const health = sourceHealth(live);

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
      <PageHeader title="Data source" description="Where your products and orders live. The source is chosen on the server, so your data never passes through the browser." />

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
