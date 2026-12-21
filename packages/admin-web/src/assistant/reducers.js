/**
 * Pure draft reducers used by the pages' assistant adapters. Each takes the page's current DRAFT and an op and returns
 * `{ draft }` (the new draft) or `{ skip: "reason" }`. Nothing here saves anything.
 */
import { AD_PLACEMENT_LABELS, SCHEMA_BY_KEY } from "@looq-store/shared";
import { assignHeader, setColumnUse } from "../lib/mapping";
import { MAX_SECTIONS, SECTION_TYPES, newSection, normalizeSections } from "../lib/home";
import { PROVIDERS, SLOT_LABELS } from "../lib/ads";
import { mergeConfig } from "../lib/storefront";
import { getByPath, isHex, isLinkHref, isMediaUrl, pathSegments, setByPath, uid } from "../lib/util";

const skip = (reason) => ({ skip: reason });
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

/** Deep merge that replaces arrays and never touches the prototype chain. */
export function mergeDeep(base, patch) {
  if (!isObj(base) || !isObj(patch)) return patch;
  const out = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    out[k] = isObj(v) && isObj(base[k]) ? mergeDeep(base[k], v) : v;
  }
  return out;
}

/* ------------------------------------------------------------- mapping */
export function mappingReducers(headers) {
  const has = (h) => headers.includes(h);
  return {
    set_mapping: (d, op) => {
      if (!SCHEMA_BY_KEY[op.field]) return skip(`“${op.field}” isn't a store field`);
      if (op.header !== null && !has(op.header)) return skip(`Your sheet has no column “${op.header}”`);
      return { draft: assignHeader(d, op.field, op.header) };
    },
    keep_as_attribute: (d, op) => (has(op.header) ? { draft: setColumnUse(d, op.header, "keep") } : skip(`Your sheet has no column “${op.header}”`)),
  };
}

/* ----------------------------------------------------------- storefront */
const SF_TOP = new Set(["storeName", "tagline", "logoUrl", "accent", "hero", "announcement", "layout", "footer", "contact", "social"]);
export const storefrontReducers = {
  set_storefront: (d, op) => {
    const segs = pathSegments(op.path);
    if (!segs || !SF_TOP.has(segs[0])) return skip(`“${op.path}” isn't a storefront setting you can change here`);
    const cur = getByPath(d, segs);
    if (cur === undefined) return skip(`“${op.path}” doesn't exist`);
    const v = op.value;
    if (typeof cur === "object" || typeof v === "object") return skip("Only single values can be set this way");
    if (typeof cur !== typeof v) return skip(`“${op.path}” expects ${typeof cur === "string" ? "text" : typeof cur}`);
    if (typeof v === "string") {
      if (v.length > 2000) return skip("That text is too long");
      const last = segs[segs.length - 1];
      if (last === "accent" && !isHex(v)) return skip("The accent colour must be a hex value like #d6001c");
      if (/url$/i.test(last) && v && !isMediaUrl(v)) return skip("Image links must start with http(s)://");
      if (/href$/i.test(last) && !isLinkHref(v)) return skip("That link isn't valid");
    }
    const next = setByPath(d, segs, v);
    return next ? { draft: mergeConfig(next) } : skip("Couldn't set that value");
  },
};

/* ------------------------------------------------------------- homepage */
const SECTION_TYPE_SET = new Set(SECTION_TYPES.map((t) => t.type));
const cleanPatch = (p) => { const { id, type, ...rest } = p; return rest; };
export const homepageReducers = {
  add_home_section: (list, op) => {
    const s = op.section;
    if (!SECTION_TYPE_SET.has(s.type)) return skip(`Unknown section type “${s.type}”`);
    if (list.length >= MAX_SECTIONS) return skip(`The homepage already has ${MAX_SECTIONS} sections`);
    const base = newSection(s.type);
    const { id, type, ...rest } = s;
    const merged = mergeDeep(base, rest);
    const [norm] = normalizeSections([{ ...merged, id: uid(s.type), type: s.type }]);
    return norm ? { draft: [...list, norm] } : skip("That section couldn't be built");
  },
  update_home_section: (list, op) => {
    let i = list.findIndex((s) => s.id === op.id);
    if (i < 0) { const same = list.filter((s) => s.type === op.id); if (same.length === 1) i = list.indexOf(same[0]); } // the model may say "hero"
    if (i < 0) return skip(`There's no homepage section “${op.id}”`);
    const merged = mergeDeep(list[i], cleanPatch(op.patch));
    const [norm] = normalizeSections([{ ...merged, id: list[i].id, type: list[i].type }]);
    return { draft: list.map((s, n) => (n === i ? norm : s)) };
  },
};

/* ------------------------------------------------------------------ ads */
const PROVIDER_SET = new Set(PROVIDERS.map((p) => p.value));
export const adsReducers = {
  set_ads_placement: (d, op) => {
    const cur = d.placements.find((p) => p.id === op.id);
    if (!cur) return skip(`There's no placement “${op.id}”`);
    const patch = {};
    const bad = [];
    for (const [k, v] of Object.entries(op.patch)) {
      if (k === "enabled" && typeof v === "boolean") patch.enabled = v;
      else if (k === "provider" && PROVIDER_SET.has(v)) patch.provider = v;
      else if ((k === "desktop" || k === "mobile") && v in SLOT_LABELS) patch[k] = v;
      else if (k === "everyN" && Number.isInteger(v) && v >= 2 && v <= 50) patch.everyN = v;
      else if (k === "frequencyCapPerSession" && Number.isInteger(v) && v >= 0 && v <= 100) patch.frequencyCapPerSession = v;
      else if (k === "googleSlot" && typeof v === "string" && v.length <= 80) patch.googleSlot = v.trim();
      else bad.push(k); // includes thirdpartySnippet: ad scripts are never taken from the assistant
    }
    if (!Object.keys(patch).length) return skip(bad.includes("thirdpartySnippet") ? "Ad tags/scripts can't be set by the assistant — paste them yourself" : "Nothing in that change can be applied");
    return { draft: { ...d, placements: d.placements.map((p) => (p.id === op.id ? { ...p, ...patch } : p)) } };
  },
};

/* -------------------------------------------------------------- product */
const CLIP = { title: 200, shortDescription: 400, description: 5000, seoTitle: 120, seoDescription: 300 };
/** Whitelist + clip a product-copy patch. */
export function cleanProductPatch(patch) {
  const out = {};
  for (const [k, max] of Object.entries(CLIP)) if (typeof patch?.[k] === "string" && patch[k].trim()) out[k] = patch[k].trim().slice(0, max);
  if (Array.isArray(patch?.tags)) out.tags = patch.tags.filter((t) => typeof t === "string" && t.trim()).map((t) => t.trim().slice(0, 40)).slice(0, 20);
  return out;
}
/** Drawer form adapter. */
export const productFormReducers = {
  set_product_copy: (f, op) => {
    if (!f.id || f.id !== op.productId) return skip("That change is for a different product");
    const p = cleanProductPatch(op.patch);
    if (!Object.keys(p).length) return skip("Nothing to change");
    const next = { ...f };
    ["title", "shortDescription", "description", "seoTitle", "seoDescription"].forEach((k) => { if (p[k] !== undefined) next[k] = p[k]; });
    if (p.tags) next.tagsText = p.tags.join(", ");
    return { draft: next };
  },
};
/** Products-list adapter: stages edits per product id until "Save N". `lookup(id)` returns the known product. */
export const productEditsReducers = (lookup) => ({
  set_product_copy: (edits, op) => {
    const prod = lookup(op.productId);
    if (!prod) return skip("That product isn't on this page — open it from the list, or copy the text");
    const p = cleanProductPatch(op.patch);
    Object.keys(p).forEach((k) => { if (k !== "tags" && p[k] === prod[k]) delete p[k]; });
    if (!Object.keys(p).length) return skip("No change from the current text");
    return { draft: { ...edits, [op.productId]: { ...(edits[op.productId] || {}), ...p } } };
  },
});

/** Whitelist an assistant-proposed creative so it can prefill the "New direct ad" dialog (never saved automatically). */
export function cleanCreativePrefill(c) {
  const out = {};
  if (typeof c?.name === "string") out.name = c.name.slice(0, 80);
  if (typeof c?.sponsor === "string") out.sponsor = c.sponsor.slice(0, 60);
  if (typeof c?.alt === "string") out.alt = c.alt.slice(0, 140);
  if (c?.mediaKind === "image" || c?.mediaKind === "video") out.mediaKind = c.mediaKind;
  if (typeof c?.mediaUrl === "string" && isMediaUrl(c.mediaUrl)) out.mediaUrl = c.mediaUrl.trim();
  if (typeof c?.mobileMediaUrl === "string" && isMediaUrl(c.mobileMediaUrl)) out.mobileMediaUrl = c.mobileMediaUrl.trim();
  if (typeof c?.link === "string" && /^https?:\/\//i.test(c.link.trim())) out.link = c.link.trim();
  if (Array.isArray(c?.placements)) out.placements = c.placements.filter((p) => typeof p === "string" && p in AD_PLACEMENT_LABELS).slice(0, 7);
  if (Number.isInteger(c?.weight) && c.weight >= 1 && c.weight <= 100) out.weight = c.weight;
  out.active = false; // proposals always start paused; the owner switches them on
  return out;
}
