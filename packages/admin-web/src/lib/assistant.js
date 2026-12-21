/**
 * Store AI (admin) — client helpers.
 *
 * Contract:  POST {API}/api/admin/assistant   (X-Admin-Key, like every admin call)
 *   body     { messages:[{role:"user"|"assistant", content}], context:{ page, entityType?, entity?, draft?, ...extras } }
 *   response { reply, proposals?:[{id,title,ops:[Op]}], suggestions?:string[], mode:"llm"|"demo" }
 *
 * Op (JSON-Patch-like, tolerant of aliases):
 *   { op:"set"|"replace"|"add"|"insert"|"remove", path:"/sections/2/props/overlay", value?, label?, target? }
 *   - path is a JSON pointer ("/a/b/0"), a dotted path ("a.b.0") or an array. "-" appends to an array.
 *   - array segments may also be an item `id` (e.g. "/sections/hero/props/overlay").
 *   - target: omitted / "draft" = the draft of the page that is open; "promotion" = the promotion draft kept in the panel.
 *     Anything else is skipped (never applied silently).
 * Applying an op only edits the DRAFT held in the browser. Saving / publishing stays a separate user action.
 */

export const ASSISTANT_PATH = "/api/admin/assistant";

const BAD = new Set(["__proto__", "constructor", "prototype"]);

export const TONES = [
  { value: "friendly", label: "Friendly" },
  { value: "professional", label: "Professional" },
  { value: "premium", label: "Premium" },
  { value: "playful", label: "Playful" },
  { value: "urgent", label: "Urgent / sale" },
  { value: "concise", label: "Short & plain" },
];

export const SCHEMA_FIELDS = [
  "title", "handle", "description", "brand", "category", "collection", "sku", "price", "compare_at_price", "stock",
  "images", "tags", "status", "gender", "rating", "rating_count", "material", "care", "seo_title", "seo_description",
];

/* ------------------------------------------------------------ paths */
export function toSegments(path) {
  if (Array.isArray(path)) return path.map(String);
  const s = String(path ?? "");
  if (s.startsWith("/")) return s.slice(1).split("/").map((x) => x.replace(/~1/g, "/").replace(/~0/g, "~"));
  return s ? s.split(".") : [];
}
const isIdx = (s) => /^\d+$/.test(s);

function childKey(node, seg) {
  if (Array.isArray(node)) {
    if (seg === "-") return node.length;
    if (isIdx(seg)) return Number(seg);
    const i = node.findIndex((x) => x && typeof x === "object" && x.id === seg);
    return i >= 0 ? i : -1;
  }
  return seg;
}

export function getAt(doc, path) {
  let cur = doc;
  for (const seg of toSegments(path)) {
    if (cur === null || typeof cur !== "object") return undefined;
    const k = childKey(cur, seg);
    if (k === -1) return undefined;
    cur = cur[k];
  }
  return cur;
}

/** Immutable apply of one op. Throws on bad paths. */
function applyOne(doc, op) {
  const segs = toSegments(op.path);
  if (!segs.length) throw new Error("empty path");
  if (segs.some((s) => BAD.has(s))) throw new Error("forbidden path");
  const walk = (node, i) => {
    const seg = segs[i];
    const last = i === segs.length - 1;
    const isArr = Array.isArray(node);
    const base = isArr ? [...node] : { ...(node || {}) };
    const key = childKey(base, seg);
    if (key === -1) throw new Error(`no item “${seg}”`);
    if (last) {
      if (op.op === "remove") {
        if (isArr) { if (key >= base.length) throw new Error("index out of range"); base.splice(key, 1); } else delete base[key];
      } else if (op.op === "insert" || (op.op === "add" && isArr)) {
        if (!isArr) throw new Error("insert needs a list");
        base.splice(Math.min(key, base.length), 0, op.value);
      } else {
        if (isArr && key > base.length) throw new Error("index out of range");
        base[key] = op.value;
      }
      return base;
    }
    let child = base[key];
    if (child === undefined || child === null) {
      if (op.op === "remove") throw new Error("path not found");
      child = isIdx(segs[i + 1]) || segs[i + 1] === "-" ? [] : {};
    } else if (typeof child !== "object") throw new Error("path runs through a value");
    base[key] = walk(child, i + 1);
    return base;
  };
  return walk(doc, 0);
}

/** -> { doc, applied:Op[], skipped:{op,reason}[] } */
export function applyOps(doc, ops) {
  let cur = doc;
  const applied = []; const skipped = [];
  ops.forEach((op) => {
    try { cur = applyOne(cur, op); applied.push(op); }
    catch (e) { skipped.push({ op, reason: e.message || "can't apply" }); }
  });
  return { doc: cur, applied, skipped };
}

/* ---------------------------------------------------------- normalise */
const OPS = new Set(["set", "replace", "add", "insert", "remove"]);
export function normalizeOp(raw) {
  if (!raw || typeof raw !== "object") return null;
  let op = String(raw.op ?? raw.type ?? "set").toLowerCase();
  if (op === "update" || op === "put") op = "set";
  if (op === "delete") op = "remove";
  if (!OPS.has(op)) return null;
  const path = raw.path ?? raw.field ?? raw.pointer;
  if (path === undefined || path === null || toSegments(path).length === 0) return null;
  const out = { op, path, target: raw.target || "draft" };
  if (op !== "remove") { if (!("value" in raw) && !("to" in raw)) return null; out.value = "value" in raw ? raw.value : raw.to; }
  if (raw.label) out.label = String(raw.label).slice(0, 120);
  return out;
}

export function normalizeResponse(res) {
  const r = res && typeof res === "object" ? res : {};
  const proposals = (Array.isArray(r.proposals) ? r.proposals : [])
    .map((p, i) => ({
      id: String(p?.id ?? `p${i}`),
      title: String(p?.title ?? "Suggested changes").slice(0, 160),
      summary: p?.summary ? String(p.summary).slice(0, 400) : "",
      ops: (Array.isArray(p?.ops) ? p.ops : []).map(normalizeOp).filter(Boolean).slice(0, 200),
    }))
    .filter((p) => p.ops.length);
  const suggestions = (Array.isArray(r.suggestions) ? r.suggestions : [])
    .map((s) => (typeof s === "string" ? s : s?.text || s?.label || ""))
    .filter(Boolean).slice(0, 6);
  return { reply: String(r.reply ?? ""), proposals, suggestions, mode: r.mode === "llm" ? "llm" : "demo" };
}

/** Keep payloads small and free of inline blobs before they leave the browser. */
export function sanitizeForAI(v, depth = 0) {
  if (v === null || v === undefined) return v;
  if (typeof v === "string") return v.startsWith("data:") ? "[inline-image]" : v.length > 4000 ? `${v.slice(0, 4000)}…` : v;
  if (typeof v !== "object") return v;
  if (depth > 8) return undefined;
  if (Array.isArray(v)) return v.slice(0, 60).map((x) => sanitizeForAI(x, depth + 1));
  const out = {};
  Object.entries(v).forEach(([k, x]) => { if (!BAD.has(k)) out[k] = sanitizeForAI(x, depth + 1); });
  return out;
}

/* ------------------------------------------------------------- display */
export function describeValue(v) {
  if (v === undefined) return "—";
  if (v === null || v === "") return "(empty)";
  if (typeof v === "string") return v.length > 220 ? `${v.slice(0, 220)}…` : v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  try { const s = JSON.stringify(v); return s.length > 220 ? `${s.slice(0, 220)}…` : s; } catch { return "…"; }
}

const pretty = (seg) => seg.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_]/g, " ");
export function opLabel(op) {
  if (op.label) return op.label;
  const segs = toSegments(op.path).filter((s) => !isIdx(s) && s !== "-");
  return pretty(segs.slice(-2).join(" · ") || "value");
}

/* ------------------------------------------------------ quick actions */
export const CAPABILITIES = {
  mapping: { id: "mapping", label: "Map columns", hint: "Suggest sheet column → field mappings" },
  fixes: { id: "mapping", label: "Fix data issues", hint: "Missing categories, bad prices, duplicate SKUs" },
  promotion: { id: "promotion", label: "Draft a promotion", hint: "Discount, rules, schedule and banner copy from one sentence" },
  text: { id: "text", label: "Better text", hint: "Titles, descriptions, SEO and banner copy" },
  design: { id: "design", label: "Design ideas", hint: "Animations, colours and layout" },
};

export function quickActionsFor(page, ctx) {
  const A = [];
  const bulk = ctx?.entityType === "products";
  if (page === "source") A.push({ cap: "mapping", label: "Suggest column mapping", prompt: "Suggest the best mapping from my sheet columns to the store fields." }, { cap: "mapping", label: "Fix data issues", prompt: "Find and fix data issues: missing categories, bad prices and duplicate SKUs." });
  if (page === "products") A.push({ cap: "text", label: bulk ? `Rewrite ${ctx.count} selected` : "Better text", prompt: bulk ? "Rewrite the titles, descriptions and SEO for the selected products." : "Rewrite this product's title, description and SEO meta.", tone: true });
  if (page === "homepage") A.push({ cap: "design", label: "Design this page", prompt: "Recommend animations, colours and layout for my homepage and apply them to the draft." }, { cap: "text", label: "Better banner copy", prompt: "Rewrite the headlines and banner copy in the sections of my homepage.", tone: true });
  if (page === "storefront") A.push({ cap: "text", label: "Better brand copy", prompt: "Improve my tagline, hero copy and announcement bar.", tone: true }, { cap: "design", label: "Pick an accent colour", prompt: "Suggest an accent colour and density that fits my store." });
  A.push({ cap: "promotion", label: "Draft a promotion", prompt: "", placeholder: "e.g. Diwali 20% off on electronics this weekend" });
  return A;
}

export const EXAMPLES = {
  source: ["Map my sheet columns to the store fields", "Which rows have bad prices or duplicate SKUs?"],
  products: ["Write a better description for this product", "Make the SEO title shorter and clearer"],
  homepage: ["Make my homepage feel premium", "Add a sale banner for this weekend"],
  storefront: ["Suggest a friendlier tagline", "What accent colour suits a home-decor store?"],
  ads: ["Which placements suit a new store?", "Explain ads.txt in one paragraph"],
};
