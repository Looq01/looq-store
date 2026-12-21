import { available } from "./format";

export const hasOptions = (p) => p.options?.length > 0 && p.variants.some((v) => Object.keys(v.options || {}).length > 0);

export const isSizeName = (n) => /^size$/i.test(String(n || "").trim());
export const isColourName = (n) => /^colou?rs?$/i.test(String(n || "").trim());
export const sizeOption = (p) => p.options?.find((o) => isSizeName(o.name)) || null;
export const colourOption = (p) => p.options?.find((o) => isColourName(o.name)) || null;

export function initialSelection(p) {
  const v = p.variants.find(available) || p.variants[0];
  if (!v) return {};
  return hasOptions(p) ? { ...v.options } : { __variant: v.id };
}

export function findVariant(p, sel) {
  if (!hasOptions(p)) return p.variants.find((v) => v.id === sel.__variant) || p.variants[0];
  return p.variants.find((v) => p.options.every((o) => v.options[o.name] === sel[o.name]));
}

/** Selection after the shopper picks `value` for option `name`; other options snap to the nearest purchasable combination. */
export function choose(p, sel, name, value) {
  const next = { ...sel, [name]: value };
  if (p.variants.some((v) => p.options.every((o) => v.options[o.name] === next[o.name]) && available(v))) return next;
  const pool = p.variants.filter((v) => v.options[name] === value);
  const best = pool.find(available) || pool[0];
  return best ? { ...best.options } : next;
}

/** Stock summary for a value of `name` given the other selected options: { available, left } (left = null when untracked / plentiful). */
export function valueStock(p, sel, name, value) {
  const vs = p.variants.filter((v) => v.options[name] === value && p.options.every((o) => o.name === name || v.options[o.name] === sel[o.name]));
  const ok = vs.filter(available);
  if (ok.length === 0) return { available: false, left: 0 };
  if (ok.some((v) => v.stock === null || v.stock === undefined)) return { available: true, left: null };
  return { available: true, left: ok.reduce((t, v) => t + v.stock, 0) };
}

/** Variant a quick "size" click should add: first purchasable one with that size (any colour). */
export function variantForSize(p, size) {
  const o = sizeOption(p);
  if (!o) return null;
  return p.variants.find((v) => v.options[o.name] === size && available(v)) || null;
}

const COLOURS = {
  black: "#111111", white: "#ffffff", ivory: "#f3efe3", cream: "#f3ecd8", beige: "#d9c7a4", sand: "#d8c3a0", tan: "#b98a5a", khaki: "#b5a56a", brown: "#6b4226", chocolate: "#4a2c1a", camel: "#c19a6b",
  grey: "#8a8a8a", gray: "#8a8a8a", charcoal: "#36393d", silver: "#c0c0c0", navy: "#1f2a4d", blue: "#2563eb", sky: "#7cc4f0", teal: "#0f766e", turquoise: "#2bb5b0", aqua: "#5ad1d1",
  green: "#15803d", olive: "#6b7a2a", mint: "#a8e0c0", lime: "#a3d630", emerald: "#047857", yellow: "#eab308", mustard: "#d4a017", gold: "#c9a227", orange: "#ea580c", rust: "#b7410e",
  red: "#d6001c", maroon: "#7a1020", burgundy: "#6d1030", wine: "#722f37", pink: "#f472b6", rose: "#e11d74", blush: "#f4c2c2", peach: "#f8b595", coral: "#f2776a", purple: "#7c3aed", lavender: "#b9a5e6", lilac: "#c8a2c8", violet: "#6d28d9", magenta: "#c026d3",
  denim: "#3b5b92", indigo: "#3730a3", multi: null, multicolour: null, multicolor: null,
};

/** CSS colour for the first known colour word in `label`, or null. */
export function cssColour(label) {
  const words = String(label || "").toLowerCase().split(/[^a-z]+/).filter(Boolean);
  for (const w of words) if (Object.prototype.hasOwnProperty.call(COLOURS, w) && COLOURS[w]) return COLOURS[w];
  return null;
}
