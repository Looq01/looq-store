import { AD_FLUID_HEIGHT, AD_PLACEMENT_LABELS, AD_SLOT_SIZES, DEFAULT_ADS } from "@looq-store/shared";
import { clone, isHttpUrl, isHttpsUrl } from "./util";

export const PLACEMENT_IDS = Object.keys(AD_PLACEMENT_LABELS);

export const PROVIDERS = [
  { value: "direct", label: "Direct / house ads", short: "Direct" },
  { value: "sponsored", label: "Sponsored products", short: "Sponsored" },
  { value: "google", label: "Google (AdSense / GAM)", short: "Google" },
  { value: "thirdparty", label: "Third-party network", short: "Third-party" },
];
export const providerLabel = (p) => PROVIDERS.find((x) => x.value === p)?.short || p;

export const SLOT_LABELS = {
  leaderboard: "Leaderboard",
  billboard: "Billboard",
  medium_rectangle: "Medium rectangle",
  large_rectangle: "Large rectangle",
  half_page: "Half page",
  wide_skyscraper: "Wide skyscraper",
  mobile_banner: "Mobile banner",
  large_mobile_banner: "Large mobile banner",
  responsive: "Responsive",
  native_infeed: "Native in-feed",
};
export const slotSizeText = (t) => {
  const s = AD_SLOT_SIZES[t];
  return s ? `${s.w}×${s.h}` : t === "responsive" ? `fluid · ${AD_FLUID_HEIGHT.responsive}px tall` : "card-sized";
};
export const slotLabel = (t) => `${SLOT_LABELS[t] || t} ${slotSizeText(t)}`;
export const SLOT_OPTIONS = Object.keys(SLOT_LABELS).map((value) => ({ value, label: slotLabel(value) }));

/** Reference table rows (IAB standard units). */
export const IAB_ROWS = [
  ["leaderboard", "Top of listing / home after hero (desktop)"],
  ["billboard", "Large home banner (desktop)"],
  ["medium_rectangle", "Sidebar or inside content — the most flexible size"],
  ["large_rectangle", "Inside content / sidebar"],
  ["half_page", "Sidebar, high visibility"],
  ["wide_skyscraper", "Narrow side column (desktop)"],
  ["mobile_banner", "Top or bottom of mobile pages"],
  ["large_mobile_banner", "Mobile hero / below gallery"],
  ["responsive", "Fills the container; height reserved to avoid layout shift"],
  ["native_infeed", "Looks like a product card inside the grid"],
].map(([type, use]) => ({ type, use }));

/** Merge a (possibly partial) server config over defaults so every placement exists, in a stable order. */
export function mergeAds(cfg) {
  const d = clone(DEFAULT_ADS);
  const c = cfg || {};
  const byId = Object.fromEntries((c.placements || []).map((p) => [p.id, p]));
  return {
    ...d, ...c,
    enabled: c.enabled ?? d.enabled,
    consent: { ...d.consent, ...(c.consent || {}) },
    google: { ...d.google, ...(c.google || {}) },
    thirdparty: { ...d.thirdparty, ...(c.thirdparty || {}) },
    placements: PLACEMENT_IDS.map((id) => ({ ...d.placements.find((p) => p.id === id), ...(byId[id] || {}), id })),
    adsTxt: c.adsTxt || "",
    cspAllowlist: Array.isArray(c.cspAllowlist) ? c.cspAllowlist : [],
  };
}

/** Strip UI-only blanks before saving. */
export function cleanAds(a) {
  return {
    ...a,
    google: { ...a.google, adsenseClientId: a.google.adsenseClientId.trim(), gamNetworkCode: a.google.gamNetworkCode.trim() },
    thirdparty: { ...a.thirdparty, scriptUrl: a.thirdparty.scriptUrl.trim() },
    placements: a.placements.map((p) => {
      const o = { ...p };
      if (o.provider !== "google") delete o.googleSlot;
      else o.googleSlot = (o.googleSlot || "").trim();
      if (o.provider !== "thirdparty") delete o.thirdpartySnippet;
      if (o.id !== "listing.infeed") delete o.everyN;
      if (!o.frequencyCapPerSession) delete o.frequencyCapPerSession;
      return o;
    }),
    adsTxt: a.adsTxt.replace(/\r\n/g, "\n").trim(),
    cspAllowlist: a.cspAllowlist.map((x) => x.trim()).filter(Boolean),
  };
}

export const CLIENT_ID_RE = /^ca-pub-\d{10,20}$/;
export const GAM_CODE_RE = /^\d{4,12}$/;
export const ADSENSE_SLOT_RE = /^\d{6,12}$/;
export const GPT_PATH_RE = /^\/\d{4,12}(\/[\w.\-]+)+$/;
export const CSP_ORIGIN_RE = /^https:\/\/(\*\.)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(:\d{1,5})?$/i;

/** -> { providers:{field:msg}, placements:{id:{field:msg}}, csp:{index:msg}, adsTxt:[{line,msg}] } */
export function validateAds(a) {
  const providers = {};
  if (a.google.adsenseClientId && !CLIENT_ID_RE.test(a.google.adsenseClientId.trim())) providers.adsenseClientId = "Looks like ca-pub-1234567890123456";
  if (a.google.enabled && !a.google.adsenseClientId.trim() && !a.google.gamNetworkCode.trim()) providers.adsenseClientId = "Add your AdSense client id (or a GAM network code) to use Google ads";
  if (a.google.gamNetworkCode && !GAM_CODE_RE.test(a.google.gamNetworkCode.trim())) providers.gamNetworkCode = "The network code is 4–12 digits";
  if (a.thirdparty.scriptUrl && !isHttpsUrl(a.thirdparty.scriptUrl)) providers.scriptUrl = "Must be a full https:// address";
  if (a.thirdparty.enabled && !a.thirdparty.scriptUrl.trim()) providers.scriptUrl = "Add the provider's script URL";

  const placements = {};
  a.placements.forEach((p) => {
    const e = {};
    if (p.enabled && p.provider === "google") {
      const s = (p.googleSlot || "").trim();
      if (!s) e.googleSlot = "Add the ad slot id or GPT path";
      else if (!ADSENSE_SLOT_RE.test(s) && !GPT_PATH_RE.test(s)) e.googleSlot = "Use an AdSense slot id (digits) or a GPT path like /1234/home_top";
      if (!a.google.enabled) e.provider = "Google is switched off in Providers";
    }
    if (p.enabled && p.provider === "thirdparty") {
      if (!(p.thirdpartySnippet || "").trim()) e.thirdpartySnippet = "Paste the provider's tag";
      else if ((p.thirdpartySnippet || "").length > 8000) e.thirdpartySnippet = "Snippet is too long (8,000 characters max)";
      if (!a.thirdparty.enabled) e.provider = "Third-party ads are switched off in Providers";
    }
    if (p.id === "listing.infeed" && (!Number.isInteger(p.everyN) || p.everyN < 2 || p.everyN > 50)) e.everyN = "Whole number from 2 to 50";
    if (p.frequencyCapPerSession !== undefined && p.frequencyCapPerSession !== null && (!Number.isInteger(p.frequencyCapPerSession) || p.frequencyCapPerSession < 0 || p.frequencyCapPerSession > 100)) e.frequencyCapPerSession = "0–100";
    if (Object.keys(e).length) placements[p.id] = e;
  });

  const csp = {};
  a.cspAllowlist.forEach((o, i) => {
    const v = o.trim();
    if (!v) return;
    if (!CSP_ORIGIN_RE.test(v)) csp[i] = "Use an https origin like https://pagead2.googlesyndication.com (no path)";
    else if (a.cspAllowlist.findIndex((x) => x.trim().toLowerCase() === v.toLowerCase()) !== i) csp[i] = "Already in the list";
  });
  return { providers, placements, csp, adsTxt: validateAdsTxt(a.adsTxt) };
}

const DOMAIN_RE = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const VARIABLES = ["contact", "subdomain", "inventorypartnerdomain", "ownerdomain", "managerdomain"];
export function validateAdsTxt(text) {
  const out = [];
  (text || "").split(/\r?\n/).forEach((raw, i) => {
    const line = raw.split("#")[0].trim();
    if (!line) return;
    const v = /^([a-z]+)\s*=\s*(.+)$/i.exec(line);
    if (v && !line.includes(",")) {
      if (!VARIABLES.includes(v[1].toLowerCase())) out.push({ line: i + 1, msg: `Unknown variable “${v[1]}”` });
      return;
    }
    const parts = line.split(",").map((x) => x.trim());
    if (parts.length < 3) { out.push({ line: i + 1, msg: "Expected: domain, publisher-id, DIRECT|RESELLER[, cert-id]" }); return; }
    if (parts.length > 4) out.push({ line: i + 1, msg: "Too many fields (max 4)" });
    if (!DOMAIN_RE.test(parts[0])) out.push({ line: i + 1, msg: `“${parts[0]}” isn't a valid domain` });
    if (!parts[1] || /\s/.test(parts[1])) out.push({ line: i + 1, msg: "Publisher id is missing or contains spaces" });
    if (!/^(DIRECT|RESELLER)$/i.test(parts[2])) out.push({ line: i + 1, msg: "Third field must be DIRECT or RESELLER" });
    if (parts[3] && !/^[a-z0-9]{6,}$/i.test(parts[3])) out.push({ line: i + 1, msg: "Certification authority id looks wrong" });
  });
  return out;
}

export const GOOGLE_ORIGINS = [
  "https://pagead2.googlesyndication.com",
  "https://googleads.g.doubleclick.net",
  "https://tpc.googlesyndication.com",
  "https://securepubads.g.doubleclick.net",
  "https://www.googletagservices.com",
  "https://partner.googleadservices.com",
  "https://fundingchoicesmessages.google.com",
];

/** CSP additions generated from the allowlist. */
export function cspSnippet(list) {
  const o = [...new Set(list.map((x) => x.trim()).filter(Boolean))].join(" ");
  if (!o) return "";
  return `Content-Security-Policy: script-src 'self' ${o}; frame-src ${o}; img-src 'self' data: https:; connect-src 'self' ${o}; style-src 'self' 'unsafe-inline'`;
}

export const originOf = (u) => { try { return isHttpsUrl(u) ? new URL(u).origin : ""; } catch { return ""; } };
export { isHttpUrl };

/* ---- creatives ---- */
export const blankCreative = () => ({
  name: "", sponsor: "", active: true, placements: [], mediaKind: "image", mediaUrl: "", mobileMediaUrl: "", alt: "", link: "", startAt: "", endAt: "", weight: 1,
});
export const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const fromLocalInput = (v) => { if (!v) return undefined; const d = new Date(v); return Number.isNaN(+d) ? undefined : d.toISOString(); };
