/**
 * Admin-assistant op registry. The assistant never writes: it returns proposals made of ops, and the CLIENT applies them
 * to the open page's DRAFT (the owner still presses Save). Ops are pure data; nothing here touches the network.
 * Op names follow the contract in @looq-store/shared/schemas (adminModelOutputSchema).
 */
import { AD_PLACEMENT_LABELS, SCHEMA_BY_KEY } from "@looq-store/shared";
import { getByPath, pathSegments } from "../lib/util";

/** op -> page group that can apply it ("note" has none). */
export const OP_GROUP = {
  set_mapping: "mapping",
  keep_as_attribute: "mapping",
  set_storefront: "storefront",
  add_home_section: "homepage",
  update_home_section: "homepage",
  set_ads_placement: "ads",
  create_creative: "ads",
  set_product_copy: "product",
  note: null,
};
export const GROUPS = {
  mapping: { path: "/source/mapping", label: "Map columns" },
  storefront: { path: "/storefront", label: "Storefront" },
  homepage: { path: "/homepage", label: "Homepage" },
  ads: { path: "/ads", label: "Ads" },
  product: { path: "/products", label: "Products" },
};

const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);
/** true when any key anywhere inside touches the prototype chain. */
export function hasForbiddenKey(v, depth = 0) {
  if (v === null || typeof v !== "object") return false;
  if (depth > 12) return true;
  if (Array.isArray(v)) return v.some((x) => hasForbiddenKey(x, depth + 1));
  return Object.keys(v).some((k) => FORBIDDEN.has(k) || hasForbiddenKey(v[k], depth + 1));
}

const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const str = (v, max = 500) => typeof v === "string" && v.length <= max;

/** Validate + copy one raw op from the server. null = unknown target or unsafe (skipped). */
export function cleanOp(raw) {
  if (!isObj(raw) || typeof raw.op !== "string" || !(raw.op in OP_GROUP)) return null;
  if (hasForbiddenKey(raw)) return null;
  switch (raw.op) {
    case "set_mapping": return str(raw.field, 60) && (raw.header === null || str(raw.header, 200)) ? { op: raw.op, field: raw.field, header: raw.header } : null;
    case "keep_as_attribute": return str(raw.header, 200) ? { op: raw.op, header: raw.header } : null;
    case "set_storefront": return str(raw.path, 80) && pathSegments(raw.path) && "value" in raw ? { op: raw.op, path: raw.path, value: raw.value } : null;
    case "add_home_section": return isObj(raw.section) ? { op: raw.op, section: raw.section } : null;
    case "update_home_section": return str(raw.id, 80) && isObj(raw.patch) ? { op: raw.op, id: raw.id, patch: raw.patch } : null;
    case "set_ads_placement": return str(raw.id, 60) && isObj(raw.patch) ? { op: raw.op, id: raw.id, patch: raw.patch } : null;
    case "create_creative": return isObj(raw.creative) ? { op: raw.op, creative: raw.creative } : null;
    case "set_product_copy": return str(raw.productId, 120) && isObj(raw.patch) ? { op: raw.op, productId: raw.productId, patch: raw.patch } : null;
    case "note": return str(raw.text, 500) ? { op: raw.op, text: raw.text } : null;
    default: return null;
  }
}

/** Server response -> safe shape. `dropped` counts ops that were unknown/unsafe. */
export function normalizeResponse(res) {
  const r = isObj(res) ? res : {};
  let dropped = 0;
  const proposals = (Array.isArray(r.proposals) ? r.proposals : []).slice(0, 5).map((p, i) => {
    const raw = Array.isArray(p?.ops) ? p.ops : [];
    const ops = raw.map(cleanOp).filter(Boolean).slice(0, 20);
    dropped += raw.length - ops.length;
    return { id: String(p?.id ?? `p${i}`).slice(0, 60), title: String(p?.title ?? "Suggested changes").slice(0, 120), ops };
  }).filter((p) => p.ops.length);
  const suggestions = (Array.isArray(r.suggestions) ? r.suggestions : []).filter((s) => typeof s === "string" && s.trim()).slice(0, 4).map((s) => s.slice(0, 80));
  return { reply: typeof r.reply === "string" ? r.reply : "", proposals, suggestions, mode: r.mode === "demo" ? "demo" : "ai", dropped };
}

/* -------------------------------------------------------------- display */
const clip = (s, n = 160) => (s.length > n ? `${s.slice(0, n)}…` : s);
export function show(v) {
  if (v === undefined) return "—";
  if (v === null || v === "") return "(empty)";
  if (typeof v === "string") return clip(v);
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  try { return clip(JSON.stringify(v)); } catch { return "…"; }
}
const humanPath = (p) => String(p).replace(/^\//, "").split(/[./]/).map((s) => s.replace(/([a-z])([A-Z])/g, "$1 $2")).join(" › ");

/** One-line description of an op. */
export function describeOp(op) {
  switch (op.op) {
    case "set_mapping": return op.header ? `Map “${SCHEMA_BY_KEY[op.field]?.label || op.field}” to column “${op.header}”` : `Unmap “${SCHEMA_BY_KEY[op.field]?.label || op.field}”`;
    case "keep_as_attribute": return `Keep column “${op.header}” as a custom attribute`;
    case "set_storefront": return `Set storefront ${humanPath(op.path)}`;
    case "add_home_section": return `Add a ${op.section?.type || "new"} section to the homepage${op.section?.title ? ` — “${clip(String(op.section.title), 50)}”` : ""}`;
    case "update_home_section": return `Update homepage section “${op.id}”`;
    case "set_ads_placement": return `Update ad placement ${AD_PLACEMENT_LABELS[op.id] || op.id}`;
    case "create_creative": return `Create direct ad “${clip(String(op.creative?.name || "Untitled"), 50)}”`;
    case "set_product_copy": return `Rewrite product copy (${Object.keys(op.patch || {}).join(", ") || "no fields"})`;
    case "note": return "Note";
    default: return op.op;
  }
}

const PRODUCT_LABEL = { title: "Title", shortDescription: "Short description", description: "Description", seoTitle: "SEO title", seoDescription: "SEO description", tags: "Tags" };
/** Before/after rows for the diff view. `adapter` = the open page's adapter (or undefined when not mounted). */
export function changeRows(op, adapter) {
  const d = adapter?.draft;
  switch (op.op) {
    case "set_mapping": return [{ label: `Column for “${SCHEMA_BY_KEY[op.field]?.label || op.field}”`, before: d ? (d.mappings?.[op.field] ?? "not mapped") : undefined, after: op.header ?? "not mapped" }];
    case "keep_as_attribute": return [{ label: `Column “${op.header}”`, before: d ? (d.custom?.includes(op.header) ? "custom attribute" : d.ignored?.includes(op.header) ? "ignored" : "unused") : undefined, after: "custom attribute" }];
    case "set_storefront": return [{ label: humanPath(op.path), before: d ? getByPath(d, op.path) : undefined, after: op.value }];
    case "add_home_section": return [{ label: "New section", before: undefined, after: `${op.section?.type || "section"}${op.section?.title ? ` · ${op.section.title}` : ""}${op.section?.subtitle ? ` · ${op.section.subtitle}` : ""}` }, ...flatten(op.section?.props, "", 6)];
    case "update_home_section": {
      const cur = Array.isArray(d) ? d.find((s) => s.id === op.id) : undefined;
      return flatten(op.patch, "", 10).map((r) => ({ ...r, before: cur ? getByPath(cur, r.path) : undefined }));
    }
    case "set_ads_placement": {
      const cur = d?.placements?.find((p) => p.id === op.id);
      return Object.entries(op.patch).map(([k, v]) => ({ label: k, before: cur ? cur[k] : undefined, after: v }));
    }
    case "create_creative": return Object.entries(op.creative).filter(([k]) => ["name", "sponsor", "mediaUrl", "link", "placements", "alt"].includes(k)).map(([k, v]) => ({ label: k, before: undefined, after: v }));
    case "set_product_copy": {
      const cur = adapter?.peek?.(op);
      return Object.entries(op.patch).filter(([k]) => k in PRODUCT_LABEL).map(([k, v]) => ({ label: PRODUCT_LABEL[k], before: cur ? cur[k] : undefined, after: Array.isArray(v) ? v.join(", ") : v, copy: typeof v === "string" || Array.isArray(v) ? (Array.isArray(v) ? v.join(", ") : v) : undefined }));
    }
    case "note": return [{ label: "", before: undefined, after: op.text }];
    default: return [];
  }
}
function flatten(obj, prefix, max, out = []) {
  if (!isObj(obj) && !Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj)) {
    if (out.length >= max) break;
    const p = prefix ? `${prefix}.${k}` : k;
    if (isObj(v)) flatten(v, p, max, out);
    else out.push({ label: humanPath(p), path: p, before: undefined, after: v });
  }
  return out;
}

/* ------------------------------------------------------- context trimming */
const SECRET_KEY = /secret|password|passwd|token|apikey|api_key|authorization|clientsecret/i;
/** Make a value safe + small: no secrets, no inline images, bounded strings/arrays/depth. */
export function sanitize(v, lim, depth = 0) {
  if (v === null || v === undefined) return v;
  if (typeof v === "string") {
    if (/^data:/i.test(v)) return "[inline file]";
    return v.length > lim.str ? `${v.slice(0, lim.str)}…` : v;
  }
  if (typeof v !== "object") return v;
  if (depth >= lim.depth) return Array.isArray(v) ? [] : undefined;
  if (Array.isArray(v)) return v.slice(0, lim.arr).map((x) => sanitize(x, lim, depth + 1));
  const out = {};
  for (const [k, x] of Object.entries(v)) {
    if (FORBIDDEN.has(k) || SECRET_KEY.test(k)) continue;
    const s = sanitize(x, lim, depth + 1);
    if (s !== undefined) out[k] = s;
  }
  return out;
}
const bytes = (o) => new TextEncoder().encode(JSON.stringify(o)).length;
export const CONTEXT_LIMIT = 6000;
const LIMITS = [
  { str: 400, arr: 40, depth: 7 }, { str: 240, arr: 24, depth: 6 }, { str: 140, arr: 14, depth: 5 },
  { str: 80, arr: 8, depth: 4 }, { str: 48, arr: 5, depth: 3 }, { str: 32, arr: 3, depth: 3 },
];
/** { page, entityType?, entity?, draft? } under CONTEXT_LIMIT bytes. */
export function trimContext(raw) {
  for (const lim of LIMITS) {
    const c = { page: String(raw.page).slice(0, 200) };
    if (raw.entityType) c.entityType = raw.entityType;
    if (raw.entity !== undefined) c.entity = sanitize(raw.entity, lim);
    if (raw.draft !== undefined) c.draft = sanitize(raw.draft, lim);
    if (bytes(c) <= CONTEXT_LIMIT) return c;
  }
  // last resort: keep the draft (what the owner is editing), drop the supporting entity
  const c = { page: String(raw.page).slice(0, 200) };
  if (raw.entityType) c.entityType = raw.entityType;
  if (raw.draft !== undefined) c.draft = sanitize(raw.draft, { str: 24, arr: 2, depth: 2 });
  return bytes(c) <= CONTEXT_LIMIT ? c : { page: c.page, entityType: c.entityType };
}
export const contextBytes = (raw) => bytes(trimContext(raw));
