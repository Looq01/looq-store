import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CheckCircle, FileArrowUp, FileCsv, FileXls, X } from "@phosphor-icons/react";
import { Button, toast } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { errMsg, fmtNum } from "../lib/util";
import { Card, Notice, PageHeader } from "../components/common";
import ValidationReport from "../components/ValidationReport";

const MAX_BYTES = 10 * 1024 * 1024;
const okName = (n) => /\.(csv|xlsx)$/i.test(n);
const size = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export default function Import() {
  const { info } = useAdmin();
  const reduced = useReducedMotion();
  const caps = info?.capabilities || {};
  const inputRef = useRef(null);
  const [drag, setDrag] = useState(false);
  const [file, setFile] = useState(null);
  const [buffer, setBuffer] = useState(null);
  const [report, setReport] = useState(null);
  const [checking, setChecking] = useState(false);
  const [importing, setImporting] = useState(false);
  const [done, setDone] = useState(null);
  const [error, setError] = useState("");

  const reset = () => { setFile(null); setBuffer(null); setReport(null); setDone(null); setError(""); if (inputRef.current) inputRef.current.value = ""; };

  const pick = async (f) => {
    if (!f) return;
    if (!okName(f.name)) { toast.error("Please choose a .csv or .xlsx file."); return; }
    if (f.size > MAX_BYTES) { toast.error("That file is over 10 MB."); return; }
    setFile(f); setReport(null); setDone(null); setError("");
    setChecking(true);
    try {
      const buf = await f.arrayBuffer();
      setBuffer(buf);
      const res = await api.importProducts(buf, f.name, true);
      setReport(res.report);
    } catch (e) {
      if (e.details?.report) setReport(e.details.report);
      setError(errMsg(e));
    } finally {
      setChecking(false);
    }
  };

  const doImport = async () => {
    setImporting(true);
    try {
      const res = await api.importProducts(buffer, file.name, false);
      setReport(res.report || report);
      setDone(res);
      toast.success(`Imported ${fmtNum(res.imported)} product${res.imported === 1 ? "" : "s"}`);
    } catch (e) {
      if (e.details?.report) setReport(e.details.report);
      toast.error(errMsg(e));
      setError(errMsg(e));
    } finally {
      setImporting(false);
    }
  };

  const canImport = !!report?.live && caps.catalogEdit && !done;

  return (
    <>
      <PageHeader title="Import" description="Check a product file against the standard columns before it goes anywhere. Validation never changes your data." />

      {info && !caps.catalogEdit && (
        <Notice tone="info" title={`Products live in ${info.label}`} className="mb-4">
          Importing is off for this source — edit your {info.source === "gsheet" ? "sheet" : "file"} instead and it updates automatically. You can still validate a file here to see exactly what would be flagged.
        </Notice>
      )}

      <div className="flex flex-col gap-6">
        <Card bodyClassName="p-4 sm:p-5">
          <div
            role="button"
            tabIndex={0}
            aria-label="Choose a product file"
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), inputRef.current?.click())}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
            className={`flex cursor-pointer flex-col items-center gap-3 rounded-card border-2 border-dashed px-6 py-10 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2
              ${drag ? "border-ink bg-tile" : "border-border hover:border-ink/40 hover:bg-tile/50"}`}
          >
            <motion.span animate={drag && !reduced ? { y: -4, scale: 1.08 } : { y: 0, scale: 1 }} className="grid h-14 w-14 place-items-center rounded-card bg-tile text-ink">
              <FileArrowUp size={28} aria-hidden="true" />
            </motion.span>
            <div>
              <p className="text-title text-ink">{drag ? "Drop it here" : "Drag a file here, or click to browse"}</p>
              <p className="mt-1 text-body text-ink-muted">CSV or Excel (.xlsx), up to 10 MB</p>
            </div>
            <input ref={inputRef} type="file" accept=".csv,.xlsx" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          </div>

          {file && (
            <motion.div initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 flex items-center gap-3 rounded-tile bg-tile px-3 py-2.5">
              {/\.xlsx$/i.test(file.name) ? <FileXls size={24} aria-hidden="true" /> : <FileCsv size={24} aria-hidden="true" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-semibold text-ink">{file.name}</p>
                <p className="text-caption text-ink-muted">{size(file.size)}{checking ? " · checking…" : report ? " · checked" : ""}</p>
              </div>
              <Button size="sm" variant="ghost" icon={X} aria-label="Remove file" onClick={reset} />
            </motion.div>
          )}
        </Card>

        {checking && <div role="status" aria-label="Validating" className="h-24 animate-pulse rounded-card bg-tile" />}

        {error && !checking && (
          <Notice tone="error" title={caps.catalogEdit ? "Couldn't complete that" : "Not imported"}>{error}</Notice>
        )}

        {report && !checking && <ValidationReport report={report} title={done ? "Import report" : "Dry-run report"} />}

        {report && !checking && !done && (
          <Card bodyClassName="p-4 sm:p-5">
            {caps.catalogEdit ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-body text-ink">
                  {report.live
                    ? <>Ready to import <span className="font-semibold">{fmtNum(report.productCount)}</span> product{report.productCount === 1 ? "" : "s"}{report.issues?.length ? ` — rows with errors are skipped` : ""}.</>
                    : "Fix the missing columns in your file before importing."}
                </p>
                <Button size="lg" icon={FileArrowUp} loading={importing} disabled={!canImport} onClick={doImport}>Import for real</Button>
              </div>
            ) : (
              <p className="text-body text-ink-muted">This was a dry run — nothing was changed. To update products, edit your {info?.label || "source"} directly.</p>
            )}
          </Card>
        )}

        {done && (
          <Notice tone="success" title={`Imported ${fmtNum(done.imported)} product${done.imported === 1 ? "" : "s"}`} action={<Button size="sm" variant="secondary" onClick={reset}>Import another</Button>}>
            <span className="inline-flex items-center gap-1.5"><CheckCircle size={16} aria-hidden="true" /> Your catalogue is updated.</span>
          </Notice>
        )}
      </div>
    </>
  );
}
