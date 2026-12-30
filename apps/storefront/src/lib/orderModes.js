/** Which ways of ordering a shopper can use, derived from `StorefrontConfig.orderModes` (docs/api.md, v5). Pure, no React. */
const digits = (s) => String(s ?? "").replace(/\D/g, "");
export const isUpiId = (v) => /^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9.-]{1,48}$/.test(String(v || "").trim());
export const isHttpUrl = (v) => { try { const u = new URL(String(v || "").trim()); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; } };
export const isTgUser = (v) => /^[A-Za-z0-9_]{3,64}$/.test(String(v || "").replace(/^@/, "").trim());

/** Chat channels that can really be used (WhatsApp needs a number; Telegram works with a username or the share link). */
export function chatChannels(chat) {
  const out = [];
  if (chat?.whatsapp?.enabled && digits(chat.whatsapp.number).length >= 8) out.push("whatsapp");
  if (chat?.telegram?.enabled) out.push("telegram");
  return out;
}

/** The own-payment provider only counts when it has everything the browser needs. */
export function ownPaymentReady(own, currency) {
  if (!own?.enabled) return false;
  switch (own.provider) {
    // a UPI link always asks for rupees, so a shop priced in anything else would charge the wrong amount
    case "upi": return isUpiId(own.upiId) && currency === "INR";
    case "link": return isHttpUrl(own.paymentLink);
    case "razorpay": return !!String(own.publishableKey || "").trim() && !!own.secretConfigured;
    case "stripe": return !!own.secretConfigured;
    default: return false;
  }
}

/**
 * Ordered list of mode ids the checkout should offer: "hosted" | "chat" | "ownPayment".
 * Medusa and read-only catalogue sources: hosted only when it can actually take orders; never empty (falls back to hosted).
 */
export function availableModes(config, { backendKind, source } = {}) {
  const m = config?.orderModes || {};
  if (backendKind === "medusa") return ["hosted"];
  const others = [];
  if (m.chat?.enabled && chatChannels(m.chat).length) others.push("chat");
  if (ownPaymentReady(m.ownPayment, source?.currency)) others.push("ownPayment");
  const hostedOn = m.hosted?.enabled !== false;
  const hostedOk = hostedOn && (source?.checkoutEnabled !== false || others.length === 0);
  const list = [...(hostedOk ? ["hosted"] : []), ...others];
  return list.length ? list : ["hosted"];
}

/** Can the shopper order at all? (hosted needs a writable source; chat / own payment don't.) */
export const canOrder = (modes, source) => modes.some((id) => id !== "hosted") || source?.checkoutEnabled !== false;

const ONE_OF = (v, list, fallback) => (list.includes(v) ? v : fallback);
const str = (v, fallback = "") => (typeof v === "string" ? v : fallback);
const rule = (v, fallback) => ONE_OF(v, ["required", "optional", "off"], fallback);

/** Merge a (possibly partial / hostile) remote `orderModes` over the defaults, field by field. */
export function mergeOrderModes(remote, d) {
  const r = remote && typeof remote === "object" ? remote : {};
  const c = r.chat && typeof r.chat === "object" ? r.chat : {};
  const o = r.ownPayment && typeof r.ownPayment === "object" ? r.ownPayment : {};
  const dc = d.chat;
  return {
    hosted: { enabled: r.hosted?.enabled !== false },
    chat: {
      enabled: c.enabled === true,
      whatsapp: { enabled: c.whatsapp ? c.whatsapp.enabled === true : dc.whatsapp.enabled, number: digits(c.whatsapp?.number) },
      telegram: { enabled: c.telegram?.enabled === true, username: str(c.telegram?.username).replace(/^@/, "").trim() },
      collect: {
        name: rule(c.collect?.name, dc.collect.name),
        phone: rule(c.collect?.phone, dc.collect.phone),
        address: rule(c.collect?.address, dc.collect.address),
        note: rule(c.collect?.note, dc.collect.note),
      },
      template: str(c.template).trim() ? str(c.template).slice(0, 2000) : dc.template,
      confirmation: str(c.confirmation).trim() ? str(c.confirmation).slice(0, 500) : dc.confirmation,
    },
    ownPayment: {
      enabled: o.enabled === true,
      provider: ONE_OF(o.provider, ["none", "razorpay", "stripe", "upi", "link"], "none"),
      publishableKey: str(o.publishableKey).trim().slice(0, 200),
      upiId: str(o.upiId).trim().slice(0, 100),
      paymentLink: str(o.paymentLink).trim().slice(0, 1000),
      secretConfigured: o.secretConfigured === true,
    },
  };
}

export const THEME_BACKGROUNDS = ["white", "warm", "cool", "blush", "sage", "night"];
export const THEME_FONTS = ["inter", "serif-sans", "rounded", "elegant", "bold"];
export const THEME_CORNERS = ["sharp", "soft", "round"];
export const mergeTheme = (r, d) => ({
  background: ONE_OF(r?.background, THEME_BACKGROUNDS, d.background),
  fontPair: ONE_OF(r?.fontPair, THEME_FONTS, d.fontPair),
  corners: ONE_OF(r?.corners, THEME_CORNERS, d.corners || "soft"),
});
/** Owner pages: only known keys with non-empty string bodies survive. */
export function mergePages(r, keys) {
  const out = {};
  if (r && typeof r === "object") for (const k of keys) if (typeof r[k] === "string" && r[k].trim()) out[k] = r[k].slice(0, 20000);
  return out;
}
