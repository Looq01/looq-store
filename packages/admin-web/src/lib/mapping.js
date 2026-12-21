import { SCHEMA_BY_KEY, SCHEMA_FIELDS, diffMapping, scoreHeader, suggestMapping } from "@looq-store/shared";

/** A mapping draft is just the editable part of a ColumnMap. */
export const emptyDraft = () => ({ mappings: {}, custom: [], ignored: [] });

export function draftFromMap(map) {
  return {
    mappings: { ...(map?.mappings || {}) },
    custom: [...(map?.custom || [])],
    ignored: [...(map?.ignored || [])],
  };
}

/** Draft built from client-side suggestions (used when nothing is saved yet). Unused columns default to "keep as attribute" like the server. */
export function draftFromSuggestions(res) {
  const mappings = {};
  res.suggestions.forEach((s) => { if (s.header) mappings[s.field] = s.header; });
  return { mappings, custom: [...res.unusedHeaders], ignored: [] };
}

export const assignedHeaders = (d) => new Set(Object.values(d.mappings).filter(Boolean));

/** Map `header` to `field` (null = unmap). A header can serve one field only; it stops being custom/ignored. */
export function assignHeader(d, field, header) {
  const mappings = { ...d.mappings };
  if (header) Object.keys(mappings).forEach((k) => { if (k !== field && mappings[k] === header) mappings[k] = null; });
  mappings[field] = header || null;
  return {
    mappings,
    custom: header ? d.custom.filter((h) => h !== header) : d.custom,
    ignored: header ? d.ignored.filter((h) => h !== header) : d.ignored,
  };
}

/** state: "keep" | "ignore" | "none" for a column that isn't mapped to a field. */
export function setColumnUse(d, header, state) {
  const mappings = { ...d.mappings };
  if (state !== "none") Object.keys(mappings).forEach((k) => { if (mappings[k] === header) mappings[k] = null; });
  return {
    mappings,
    custom: state === "keep" ? [...new Set([...d.custom, header])] : d.custom.filter((h) => h !== header),
    ignored: state === "ignore" ? [...new Set([...d.ignored, header])] : d.ignored.filter((h) => h !== header),
  };
}
export const columnUse = (d, header) => (d.custom.includes(header) ? "keep" : d.ignored.includes(header) ? "ignore" : "none");

/** Apply every suggestion to fields that are still unmapped (never overrides the owner's choices). */
export function autoMap(d, res) {
  let next = d;
  res.suggestions.forEach((s) => {
    if (s.header && !next.mappings[s.field] && !assignedHeaders(next).has(s.header)) next = assignHeader(next, s.field, s.header);
  });
  return next;
}

export const levelOfScore = (c) => (c >= 0.999 ? "exact" : c >= 0.85 ? "high" : c >= 0.6 ? "medium" : c > 0 ? "low" : "none");

/** Confidence of a (field, header) pair: use the suggestion when it is that very pair, else score the pair directly. */
export function pairConfidence(field, header, suggestions) {
  if (!header) return { level: "none", confidence: 0 };
  const sug = suggestions?.suggestions?.find((s) => s.field === field);
  if (sug?.header === header) return { level: sug.level, confidence: sug.confidence };
  const c = scoreHeader(header, SCHEMA_BY_KEY[field]);
  return { level: levelOfScore(c), confidence: c };
}

export const missingRequired = (d) => SCHEMA_FIELDS.filter((f) => f.required && !d.mappings[f.key]).map((f) => f.key);

export const samplesFor = (headers, sampleRows, header, n = 3) => {
  const i = headers.indexOf(header);
  if (i < 0) return [];
  return sampleRows.map((r) => String(r?.[i] ?? "").trim()).filter(Boolean).slice(0, n);
};

/** Unmapped, non-attr columns of the sheet. */
export const unusedColumns = (headers, d) => {
  const used = assignedHeaders(d);
  return headers.filter((h) => h && !used.has(h) && !/^attr:/i.test(h));
};

/**
 * Issues for the CURRENT draft (instant feedback while editing). Row-level issues, "low confidence" and "no mapping saved"
 * come from the server (it sees every row); the mapping-level ones are recomputed here from the draft.
 */
export function liveIssues(status, draft, serverIssues) {
  const headers = status?.headers || [];
  const out = [];
  const fakeMap = { ...(status?.mapping || {}), mappings: draft.mappings, custom: draft.custom, ignored: draft.ignored, sheetHeaders: headers };
  // mapped_column_removed / required_unmapped straight from the shared rules
  diffMapping(fakeMap, headers).forEach((i) => { if (i.code !== "new_column") out.push(i); });
  // diffMapping only looks at keys already in the map: add the required fields that have no entry at all
  SCHEMA_FIELDS.filter((f) => f.required && !draft.mappings[f.key] && !out.some((i) => i.code === "required_unmapped" && i.fix?.field === f.key))
    .forEach((f) => out.push({ code: "required_unmapped", severity: "error", message: `Required field '${f.label}' is not mapped to any column`, fix: { action: "map_field", field: f.key } }));
  // offer a suggestion when there is one
  out.forEach((i) => {
    if (i.code === "required_unmapped" && i.fix?.field && !i.fix.header) {
      const s = status?.suggestions?.suggestions?.find((x) => x.field === i.fix.field);
      if (s?.header) i.fix = { ...i.fix, header: s.header, suggested: true };
    }
    if (i.code === "mapped_column_removed" && i.fix?.field) {
      const s = status?.suggestions?.suggestions?.find((x) => x.field === i.fix.field);
      i.fix = { action: "map_field", field: i.fix.field, header: s?.header && s.header !== i.fix.header ? s.header : undefined, suggested: !!s?.header };
    }
  });
  unusedColumns(headers, draft).filter((h) => columnUse(draft, h) === "none").forEach((h) =>
    out.push({ code: "new_column", severity: "info", message: `Column '${h}' isn't used yet — keep it as a custom attribute or ignore it`, fix: { action: "keep_as_attribute", header: h } }));
  (serverIssues || []).forEach((i) => { if (!["required_unmapped", "mapped_column_removed", "new_column"].includes(i.code)) out.push(i); });
  const rank = { error: 0, warning: 1, info: 2 };
  return out.map((i, idx) => ({ ...i, key: `${i.code}|${i.fix?.field || i.fix?.header || idx}|${idx}` })).sort((a, b) => rank[a.severity] - rank[b.severity]);
}

export { suggestMapping };

/** Which fields differ between two saved maps (for the history list). */
export function changedFields(prev, cur) {
  const rows = [];
  const keys = new Set([...Object.keys(prev?.mappings || {}), ...Object.keys(cur?.mappings || {})]);
  keys.forEach((k) => {
    const a = prev?.mappings?.[k] || null;
    const b = cur?.mappings?.[k] || null;
    if (a !== b) rows.push({ field: SCHEMA_BY_KEY[k]?.label || k, from: a, to: b });
  });
  const diffList = (a = [], b = []) => ({ added: b.filter((x) => !a.includes(x)), removed: a.filter((x) => !b.includes(x)) });
  const c = diffList(prev?.custom, cur?.custom);
  const g = diffList(prev?.ignored, cur?.ignored);
  c.added.forEach((h) => rows.push({ field: `Column “${h}”`, from: null, to: "custom attribute" }));
  g.added.forEach((h) => rows.push({ field: `Column “${h}”`, from: null, to: "ignored" }));
  return rows;
}

export const BADGE = {
  exact: { label: "Exact", cls: "bg-success/10 text-success" },
  high: { label: "High", cls: "bg-success/10 text-success" },
  medium: { label: "Medium", cls: "bg-warning/10 text-warning" },
  low: { label: "Low", cls: "bg-danger/10 text-danger" },
  none: { label: "Manual", cls: "bg-tile text-ink-muted" },
};
