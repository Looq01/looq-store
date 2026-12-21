import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, ArrowsClockwise, CheckCircle, Info, Lightning, Prohibit, Warning, WarningCircle } from "@phosphor-icons/react";
import { SCHEMA_FIELDS } from "@looq-store/shared";
import { formatMoney } from "@looq-store/shared";
import { Button, Img, Select, SkeletonBlock } from "@looq-store/shared/ui";
import { BADGE, assignedHeaders, columnUse, pairConfidence, samplesFor } from "../../lib/mapping";
import { safeHttpUrl } from "../../lib/util";
import { Card, Drawer, Notice, Pill, Segmented } from "../common";
import { changedFields } from "../../lib/mapping";
import { fmtDateTime } from "../../lib/util";

/* ------------------------------------------------------------ banner */
export function StatusBanner({ status, info, tenant, dirty }) {
  const m = status.mapping;
  if (status.state === "unsupported") {
    const medusa = info?.source === "medusa" || tenant?.backend === "medusa";
    return (
      <Notice tone="info" title="Nothing to map for this store" action={<Link to="/source"><Button size="sm" variant="secondary">Back to Source</Button></Link>}>
        {medusa
          ? "Your products come from Medusa, which already has its own product structure — there are no sheet columns to match. Edit products in Medusa and they appear here."
          : "The demo catalogue uses our standard columns, so there's nothing to map. Connect your own Google Sheet, Excel or CSV file to map your own column names."}
      </Notice>
    );
  }
  if (status.state === "needs_mapping") {
    return <Notice tone="warning" title="Confirm your column mapping to go live">Your catalogue stays offline until you review and save how your sheet's columns match our fields. It takes a minute — we've pre-filled our best guesses.</Notice>;
  }
  if (status.state === "needs_remap") {
    return <Notice tone="warning" title="Your sheet changed since you last mapped it">A column was added, removed or renamed. The previous mapping keeps serving every row whose columns still exist — fix what's flagged below, then save.</Notice>;
  }
  const auto = m?.autoConfirmed || (status.suggestions?.autoConfirmable && m?.confirmed);
  return (
    <Notice tone="success" title={auto ? "Auto-confirmed — your columns matched" : "Your columns are mapped and the catalogue is live"}>
      {auto
        ? "Every required field matched a column with high confidence, so we confirmed the mapping for you. You can still review or change anything below."
        : `Mapping version ${m?.version ?? 1} is in use.`}
      {dirty ? " You have unsaved changes." : ""}
    </Notice>
  );
}

/* ----------------------------------------------------------- field table */
function ConfidenceBadge({ field, header, suggestions }) {
  if (!header) return <span className="text-caption text-ink-muted">—</span>;
  const { level, confidence } = pairConfidence(field, header, suggestions);
  const b = BADGE[level];
  return <span title={level === "none" ? "You chose this column" : `Match confidence ${Math.round(confidence * 100)}%`} className={`inline-flex items-center rounded-pill px-2 py-0.5 text-caption font-medium ${b.cls}`}>{b.label}{level !== "none" && <span className="sr-only"> match</span>}</span>;
}

export function FieldTable({ status, draft, onAssign, highlight }) {
  const reduced = useReducedMotion();
  const [filter, setFilter] = useState("all");
  const headers = status.headers;
  const usedBy = useMemo(() => {
    const m = {};
    SCHEMA_FIELDS.forEach((f) => { const h = draft.mappings[f.key]; if (h) m[h] = f; });
    return m;
  }, [draft.mappings]);
  const baseOptions = useMemo(() => [
    { value: "", label: "— not mapped —" },
    ...headers.filter(Boolean).map((h) => ({ value: h, label: h })),
  ], [headers]);

  const groups = [["product", "Product fields"], ["variant", "Variant fields (price, stock, options)"]].map(([level, title]) => ({
    level, title,
    fields: SCHEMA_FIELDS.filter((f) => f.level === level)
      .sort((a, b) => Number(b.required) - Number(a.required))
      .filter((f) => (filter === "required" ? f.required : filter === "unmapped" ? !draft.mappings[f.key] : true)),
  }));

  return (
    <Card title="Match your columns to our fields" description="Pick which column of your sheet holds each piece of information. Required fields come first."
      action={<Segmented label="Show" value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, { value: "required", label: "Required" }, { value: "unmapped", label: "Unmapped" }]} />}
      bodyClassName="p-0">
      {groups.map((g) => (g.fields.length === 0 ? null : (
        <section key={g.level} aria-label={g.title}>
          <h3 className="border-b border-border bg-tile/50 px-5 py-2 text-caption font-semibold uppercase tracking-wide text-ink-muted">{g.title}</h3>
          <ul>
            {g.fields.map((f) => {
              const header = draft.mappings[f.key] || "";
              const missing = header && !headers.includes(header);
              const options = missing ? [...baseOptions, { value: header, label: `${header} (not in sheet)` }] : baseOptions.map((o) => (o.value && usedBy[o.value] && usedBy[o.value].key !== f.key ? { ...o, description: `Now used for ${usedBy[o.value].label}` } : o));
              const samples = samplesFor(headers, status.sampleRows, header);
              const hl = highlight === f.key;
              return (
                <motion.li key={f.key} id={`field-${f.key}`}
                  animate={hl && !reduced ? { backgroundColor: ["rgba(214,0,28,0.10)", "rgba(214,0,28,0)"] } : { backgroundColor: "rgba(0,0,0,0)" }}
                  transition={{ duration: 1.6 }}
                  className={`grid gap-3 border-b border-border/70 px-5 py-3.5 last:border-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1fr)] md:items-center ${hl ? "ring-2 ring-inset ring-accent/60" : ""}`}>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-body font-semibold text-ink">{f.label}{f.required && <Pill tone={header ? "neutral" : "danger"}>Required</Pill>}</p>
                    {f.hint && <p className="text-caption text-ink-muted">{f.hint}</p>}
                  </div>
                  <Select id={`map-sel-${f.key}`} label={`Column for ${f.label}`} searchable value={header} onChange={(v) => onAssign(f.key, v || null)} options={options} placeholder="— not mapped —" error={f.required && !header ? true : missing ? true : undefined} />
                  <div className="min-w-0 text-caption">
                    <div className="flex items-center gap-2"><ConfidenceBadge field={f.key} header={header} suggestions={status.suggestions} />{missing && <span className="text-danger">Column no longer in your sheet</span>}</div>
                    {samples.length > 0 && <p className="mt-1 truncate text-ink-muted" title={samples.join(" · ")}>e.g. {samples.map((s) => (s.length > 28 ? `${s.slice(0, 28)}…` : s)).join(" · ")}</p>}
                  </div>
                </motion.li>
              );
            })}
          </ul>
        </section>
      )))}
      {groups.every((g) => g.fields.length === 0) && <p className="px-5 py-8 text-center text-body text-ink-muted">No fields match this filter.</p>}
    </Card>
  );
}

/* ------------------------------------------------------ still missing */
export function MissingRequired({ keys, onFocus }) {
  if (!keys.length) return null;
  return (
    <Notice tone="error" title={`Still missing: ${keys.length} required field${keys.length === 1 ? "" : "s"}`}>
      <ul className="mt-1 flex flex-wrap gap-2">
        {keys.map((k) => {
          const f = SCHEMA_FIELDS.find((x) => x.key === k);
          return <li key={k}><button type="button" onClick={() => onFocus(k)} className="inline-flex items-center gap-1 rounded-pill border border-danger/30 bg-surface px-3 py-1 text-label text-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">{f?.label || k} <ArrowRight size={12} aria-hidden="true" /></button></li>;
        })}
      </ul>
    </Notice>
  );
}

/* ------------------------------------------------------ unused columns */
export function UnusedColumns({ status, draft, headers, onUse }) {
  const used = assignedHeaders(draft);
  const list = headers.filter((h) => h && !used.has(h) && !/^attr:/i.test(h));
  return (
    <Card title="Columns we don't use yet" description="Keep a column as a custom attribute (shoppers can filter by it) or ignore it. Ignored columns are simply skipped.">
      {list.length === 0 ? <p className="text-body text-ink-muted">Every column is matched to a field.</p> : (
        <ul className="flex flex-col divide-y divide-border/70">
          {list.map((h) => {
            const sample = samplesFor(headers, status.sampleRows, h, 1)[0];
            return (
              <li key={h} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0"><p className="truncate text-body font-semibold text-ink">{h}</p>{sample && <p className="truncate text-caption text-ink-muted">e.g. {sample}</p>}</div>
                <Segmented label={`What to do with ${h}`} value={columnUse(draft, h)} onChange={(v) => onUse(h, v)} options={[{ value: "keep", label: "Keep as attribute" }, { value: "ignore", label: "Ignore" }]} />
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* ----------------------------------------------------- issues & fixes */
const SEV = {
  error: { Icon: WarningCircle, cls: "text-danger", label: "Error" },
  warning: { Icon: Warning, cls: "text-warning", label: "Warning" },
  info: { Icon: Info, cls: "text-ink-muted", label: "Info" },
};
export function IssuesPanel({ issues, onFix, onIgnore, loading }) {
  return (
    <Card title="Issues & fixes" description={issues.length ? `${issues.length} thing${issues.length === 1 ? "" : "s"} to look at` : undefined}>
      {loading && !issues.length ? <SkeletonBlock className="h-16 w-full" rounded="rounded-card" /> : issues.length === 0 ? (
        <p className="flex items-center gap-2 text-body text-ink"><CheckCircle size={20} weight="fill" className="text-success" aria-hidden="true" /> No issues found.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {issues.map((i) => {
            const s = SEV[i.severity] || SEV.info;
            const fix = i.fix;
            const label = !fix ? null : fix.action === "map_field" ? (fix.header && fix.suggested ? `Map to “${fix.header}”` : "Choose column")
              : fix.action === "keep_as_attribute" ? "Keep as attribute" : fix.action === "ignore_column" ? "Ignore column"
              : `View ${fix.rows?.length || ""} row${fix.rows?.length === 1 ? "" : "s"}`.replace("  ", " ");
            return (
              <li key={i.key} className="flex flex-col gap-2 rounded-card border border-border p-3 sm:flex-row sm:items-start">
                <s.Icon size={20} weight="fill" className={`mt-0.5 shrink-0 ${s.cls}`} aria-label={s.label} />
                <p className="min-w-0 flex-1 text-body text-ink">{i.message}</p>
                {fix && (
                  <div className="flex shrink-0 flex-wrap gap-1.5">
                    <Button size="sm" variant="secondary" icon={Lightning} onClick={() => onFix(i)}>{label}</Button>
                    {fix.action === "keep_as_attribute" && i.code === "new_column" && <Button size="sm" variant="ghost" icon={Prohibit} onClick={() => onIgnore(i)}>Ignore</Button>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------- preview */
function PreviewCard({ p }) {
  const img = safeHttpUrl(p.images?.[0] || "") || (/^data:image\//.test(p.images?.[0] || "") ? p.images[0] : "");
  const path = (p.categoryPath?.length ? p.categoryPath : [p.category]).filter(Boolean).join(" › ");
  const out = p.stock !== null && p.stock !== undefined && p.stock <= 0;
  return (
    <li className="overflow-hidden rounded-card border border-border bg-surface">
      <Img src={img} alt="" ratio="4/3" className="rounded-none" />
      <div className="flex flex-col gap-0.5 p-3">
        {p.brand && <p className="truncate text-caption font-medium uppercase tracking-wide text-ink-muted">{p.brand}</p>}
        <p className="line-clamp-2 text-label font-semibold text-ink">{p.title || "Untitled"}</p>
        <p className="flex items-baseline gap-1.5"><span className="text-body font-bold tabular-nums text-ink">{formatMoney(p.price ?? 0, p.currency || "INR")}</span>{p.compareAtPrice > p.price && <span className="text-caption tabular-nums text-ink-muted line-through">{formatMoney(p.compareAtPrice, p.currency || "INR")}</span>}</p>
        {path && <p className="truncate text-caption text-ink-muted" title={path}>{path}</p>}
        <p className={`text-caption ${out ? "font-semibold text-danger" : "text-ink-muted"}`}>{p.stock === null || p.stock === undefined ? "Stock not tracked" : out ? "Out of stock" : `${p.stock} in stock`}</p>
      </div>
    </li>
  );
}
export function PreviewPanel({ items, dirty, loading, error }) {
  const list = (items || []).slice(0, 6);
  return (
    <Card title="Store preview" description="The first rows as shoppers will see them.">
      {dirty && <p className="mb-3 flex items-center gap-1.5 text-caption text-ink-muted" role="status"><ArrowsClockwise size={14} className={loading ? "animate-spin" : ""} aria-hidden="true" /> Preview reflects your unsaved mapping.</p>}
      {error && <Notice tone="warning" className="mb-3">Couldn't refresh the preview: {error.message}</Notice>}
      {list.length === 0 ? (
        loading ? <div role="status" aria-label="Loading preview" className="grid grid-cols-2 gap-3">{[0, 1].map((i) => <SkeletonBlock key={i} className="h-48" rounded="rounded-card" />)}</div>
          : <p className="text-body text-ink-muted">No products to show yet — map the required fields (handle, title, category and price) and the first rows will appear here.</p>
      ) : (
        <ul className={`grid grid-cols-2 gap-3 transition-opacity xl:grid-cols-3 ${loading ? "opacity-60" : ""}`}>{list.map((p, i) => <PreviewCard key={p.id || i} p={p} />)}</ul>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------- history */
export function HistoryDrawer({ open, onClose, items, loading, error, onLoad, currentVersion }) {
  const sorted = useMemo(() => (items || []).slice().sort((a, b) => b.version - a.version), [items]);
  return (
    <Drawer open={open} onClose={onClose} title="Mapping history" subtitle="Every save creates a new version. Loading one only fills the editor — you still save it yourself." width="max-w-xl">
      {loading ? <SkeletonBlock className="h-40 w-full" rounded="rounded-card" /> : error ? <Notice tone="error">{error.message}</Notice> : sorted.length === 0 ? <p className="text-body text-ink-muted">No saved versions yet.</p> : (
        <ol className="flex flex-col gap-3">
          {sorted.map((v, idx) => {
            const prev = sorted[idx + 1];
            const rows = changedFields(prev, v);
            return (
              <li key={v.version} className="rounded-card border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-body font-semibold text-ink">Version {v.version}{v.version === currentVersion && <Pill tone="success">In use</Pill>}{v.autoConfirmed && <Pill>Auto-confirmed</Pill>}</p>
                  <p className="text-caption text-ink-muted">{v.updatedAt ? fmtDateTime(v.updatedAt) : ""}</p>
                </div>
                <div className="mt-2 text-caption text-ink-muted">
                  {!prev ? "First mapping" : rows.length === 0 ? "No field changes" : (
                    <ul className="flex flex-col gap-0.5">{rows.slice(0, 8).map((r, i) => <li key={i}><span className="font-medium text-ink">{r.field}:</span> {r.from ? `${r.from} → ` : ""}{r.to || "not mapped"}</li>)}{rows.length > 8 && <li>…and {rows.length - 8} more</li>}</ul>
                  )}
                </div>
                {v.version !== currentVersion && <Button size="sm" variant="secondary" className="mt-3" onClick={() => onLoad(v)}>Load into editor</Button>}
              </li>
            );
          })}
        </ol>
      )}
    </Drawer>
  );
}
