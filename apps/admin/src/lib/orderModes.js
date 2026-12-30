/* Helpers for the Order modes page and the Orders page (chat / UPI / link orders). Pure functions. */
import { formatMoney } from "@looq-store/shared";

export const CHAT_PLACEHOLDERS = [
  { key: "store_name", label: "Store name" },
  { key: "order_ref", label: "Order number" },
  { key: "items", label: "Items" },
  { key: "total", label: "Total" },
  { key: "customer_name", label: "Customer name" },
  { key: "customer_phone", label: "Customer phone" },
  { key: "customer_address", label: "Customer address" },
  { key: "note", label: "Note" },
  { key: "order_link", label: "Order link" },
];
export const CONFIRMATION_PLACEHOLDERS = CHAT_PLACEHOLDERS.filter((p) => ["store_name", "order_ref"].includes(p.key));

export const FIELD_RULES = [
  { value: "required", label: "Required" },
  { value: "optional", label: "Optional" },
  { value: "off", label: "Off" },
];
export const COLLECT_FIELDS = [
  { key: "name", label: "Name", placeholder: "customer_name" },
  { key: "phone", label: "Phone", placeholder: "customer_phone" },
  { key: "address", label: "Address", placeholder: "customer_address" },
  { key: "note", label: "Note", placeholder: "note" },
];

export const PROVIDERS = [
  { value: "none", label: "None" },
  { value: "razorpay", label: "Razorpay" },
  { value: "stripe", label: "Stripe" },
  { value: "upi", label: "UPI (direct)" },
  { value: "link", label: "Payment link" },
];

/* ---------- validation ---------- */
export const digitsOnly = (v) => String(v || "").replace(/\D+/g, "");
/** Digits with country code, no leading zero, 8-15 digits (E.164 without "+"). */
export const isWhatsappNumber = (v) => /^[1-9]\d{7,14}$/.test(String(v || ""));
export const cleanTelegramUsername = (v) => String(v || "").trim().replace(/^@+/, "").replace(/[^A-Za-z0-9_]/g, "");
export const isTelegramUsername = (v) => /^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(String(v || ""));
export const isUpiId = (v) => /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9.-]{1,48}$/.test(String(v || "").trim());
export const looksLikeSecretKey = (v) => /^(sk_|rk_)/i.test(String(v || "").trim());
export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim());

export const waLink = (number, text) => `https://wa.me/${digitsOnly(number)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/* ---------- template preview ---------- */
export function sampleChatData(storeName, siteUrl, collect, currency = "USD") {
  const base = (siteUrl || "https://yourstore.example").replace(/\/+$/, "");
  const on = (k, v) => (collect?.[k] === "off" ? "" : v);
  return {
    store_name: storeName || "Your Store",
    order_ref: "LQ-7K3M9P",
    items: `2 x Cotton tee (M) - ${formatMoney(48, currency)}\n1 x Canvas cap - ${formatMoney(18, currency)}`,
    total: formatMoney(66, currency),
    customer_name: on("name", "Maya Carter"),
    customer_phone: on("phone", "+1 415 555 0142"),
    customer_address: on("address", "221 Market Street, San Francisco"),
    note: on("note", "Please call before delivery"),
    order_link: `${base}/o#eyJsIjpb...`,
  };
}

/** Fill {{placeholders}} exactly as the storefront does: a line whose placeholder value is empty is dropped whole,
 * unknown placeholders are removed. */
export function renderTemplate(template, data) {
  const out = [];
  for (const line of String(template || "").replace(/\r\n?/g, "\n").split("\n")) {
    let drop = false;
    let had = false;
    const text = line.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) => {
      had = true;
      const key = k.toLowerCase();
      if (!(key in data)) return "";
      const v = data[key];
      if (v == null || String(v).trim() === "") { drop = true; return ""; }
      return String(v);
    });
    if (drop || (had && !text.trim())) continue;
    out.push(text.replace(/[ \t]+$/, ""));
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/* ---------- plain-words editing ----------
 * Shop owners never see {{customer_name}}. In the editor a placeholder reads as [Customer name]; it is stored as
 * {{customer_name}} so the storefront and server keep working unchanged. */
const LABEL_BY_KEY = Object.fromEntries(CHAT_PLACEHOLDERS.map((p) => [p.key, p.label]));
const KEY_BY_LABEL = Object.fromEntries(CHAT_PLACEHOLDERS.map((p) => [p.label.toLowerCase(), p.key]));
export const friendlyToken = (key) => `[${LABEL_BY_KEY[key] || key}]`;
export const toFriendly = (template) =>
  String(template || "").replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (m, k) => (LABEL_BY_KEY[k.toLowerCase()] ? friendlyToken(k.toLowerCase()) : m));
export const fromFriendly = (text) =>
  String(text || "").replace(/\[([^\[\]\n]{2,30})\]/g, (m, label) => {
    const key = KEY_BY_LABEL[label.trim().toLowerCase()];
    return key ? `{{${key}}}` : m;
  });

/* ---------- the simple message builder ----------
 * A message is: a first line, then the parts the owner ticks (each with the words shown before it), then an optional
 * last line. Groups are separated by a blank line. Anything the builder can't read back is edited as free text. */
export const MESSAGE_PARTS = [
  { key: "order_ref", label: "Order number", group: 0, before: "Order no:" },
  { key: "items", label: "What they're buying", group: 1, before: "" },
  { key: "total", label: "Total price", group: 2, before: "Total:" },
  { key: "customer_name", label: "Their name", group: 3, before: "Name:", field: "name" },
  { key: "customer_phone", label: "Their phone", group: 3, before: "Phone:", field: "phone" },
  { key: "customer_address", label: "Their address", group: 3, before: "Address:", field: "address" },
  { key: "note", label: "Their note", group: 3, before: "Note:", field: "note" },
  { key: "order_link", label: "Link to the order page", group: 4, before: "Order details:" },
];
const PART_KEYS = MESSAGE_PARTS.map((p) => p.key);

export const defaultMessageParts = () => MESSAGE_PARTS.map((p) => ({ key: p.key, on: true, before: p.before }));

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Show the store's own name instead of {{store_name}} in a line, and the reverse. */
export const lineToPlain = (line, storeName) => String(line || "").replace(/\{\{\s*store_name\s*\}\}/g, storeName || "Your store");
export const lineFromPlain = (line, storeName) => {
  const name = (storeName || "Your store").trim();
  const clean = String(line || "").replace(/[\r\n]+/g, " ");
  return name ? clean.replace(new RegExp(escRe(name), "gi"), "{{store_name}}") : clean;
};

export function buildTemplate({ opening, parts, closing }) {
  const groups = [[], [], [], [], []];
  const first = String(opening || "").trim();
  for (const p of parts) {
    if (!p.on) continue;
    const def = MESSAGE_PARTS.find((d) => d.key === p.key);
    const before = String(p.before || "").replace(/[\r\n]+/g, " ").trim();
    if (p.key === "items") groups[def.group].push(before ? `${before}\n{{items}}` : "{{items}}");
    else groups[def.group].push(before ? `${before} {{${p.key}}}` : `{{${p.key}}}`);
  }
  const head = [first, ...groups[0]].filter(Boolean).join("\n");
  const blocks = [head, ...groups.slice(1).map((g) => g.join("\n")), String(closing || "").trim()];
  return blocks.filter(Boolean).join("\n\n");
}

/** Read a stored template back into builder state, or null when it was written by hand in a way the builder can't show. */
export function parseTemplate(template) {
  const lines = String(template || "").replace(/\r\n?/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { opening: "", parts: defaultMessageParts().map((p) => ({ ...p, on: false })), closing: "" };
  const found = {};
  let opening = "";
  let closing = "";
  let pendingItemsLabel = null;
  const legacy = /\s*\(ref \{\{\s*order_ref\s*\}\}\)\s*:?\s*$/;
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (i === 0 && legacy.test(line)) {
      opening = line.replace(legacy, ".").replace(/\s+\.$/, ".");
      found.order_ref = { before: "Order no:" };
      continue;
    }
    const keys = [...line.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)].map((m) => m[1].toLowerCase()).filter((k) => k !== "store_name");
    if (!keys.length) {
      if (i === 0) opening = line;
      else if (i === lines.length - 1) closing = line;
      else if (/\{\{\s*items\s*\}\}/.test(lines[i + 1] || "") && pendingItemsLabel === null) pendingItemsLabel = line;
      else return null;
      continue;
    }
    if (keys.length > 1 || !PART_KEYS.includes(keys[0]) || found[keys[0]]) return null;
    const m = line.match(/^(.*?)\s*\{\{\s*[a-zA-Z0-9_]+\s*\}\}$/);
    if (!m || /\{\{/.test(m[1])) return null;
    if (keys[0] === "items") {
      if (m[1]) return null;
      found.items = { before: pendingItemsLabel || "" };
      pendingItemsLabel = null;
    } else found[keys[0]] = { before: m[1] };
  }
  if (pendingItemsLabel !== null) return null;
  // Parts must appear in the builder's order, or rebuilding would reshuffle the owner's message.
  const order = Object.keys(found);
  const canonical = PART_KEYS.filter((k) => found[k]);
  if (order.join() !== canonical.join()) return null;
  const parts = MESSAGE_PARTS.map((d) => ({ key: d.key, on: !!found[d.key], before: found[d.key] ? found[d.key].before : d.before }));
  return { opening, parts, closing };
}

/* ---------- Orders page helpers ---------- */
export const OFF_PLATFORM_METHODS = ["chat", "upi", "link", "own_razorpay", "own_stripe"];
export const PAYMENT_LABELS = { cod: "COD", mock: "Card (demo)", razorpay: "Razorpay", chat: "Chat order", upi: "UPI", link: "Payment link", stripe: "Stripe", own_razorpay: "Razorpay (own account)", own_stripe: "Stripe (own account)" };
export const paymentLabel = (m) => PAYMENT_LABELS[m] || String(m || "").toUpperCase();
export const isOffPlatform = (o) => OFF_PLATFORM_METHODS.includes(o?.paymentMethod);

export const statusLabel = (s) => { const t = String(s || "").replace(/_/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); };

/* Which status can follow which. A copy of the server's rules (looq-store-server src/commerce/orders.ts), so only moves that
 * will be accepted are offered. Orders paid outside the platform checkout may skip steps. */
const HOSTED_NEXT = {
  pending: ["paid", "processing", "cancelled"],
  paid: ["processing", "cancelled", "refunded"],
  processing: ["shipped", "cancelled", "refunded"],
  shipped: ["delivered", "cancelled"],
  delivered: ["refunded"],
};
const OWNER_NEXT = {
  pending: ["paid", "processing", "shipped", "delivered", "cancelled"],
  paid: ["processing", "shipped", "delivered", "cancelled", "refunded"],
  processing: ["shipped", "delivered", "cancelled", "refunded"],
  shipped: ["delivered", "cancelled"],
  delivered: ["refunded"],
};
export const nextStatuses = (order) => (isOffPlatform(order) ? OWNER_NEXT : HOSTED_NEXT)[order?.status] || [];

/** What the buyer reads for each status on the shop's "Track order" page (storefront pages/OrderStatus.jsx). */
export const BUYER_SEES = {
  pending: "“Order placed. We've received your order.”",
  paid: "“Order placed”, marked Paid.",
  processing: "“Processing. Your items are being prepared.”",
  shipped: "“Shipped. On its way to you.”",
  delivered: "“Delivered.”",
  cancelled: "“This order was cancelled.”",
  refunded: "“Your payment has been refunded.”",
};
/** When to choose it, or what else it does. */
export const STATUS_TIPS = {
  paid: "Choose it once the money is in your account.",
  processing: "Choose it when you start packing.",
  shipped: "Choose it once the parcel has left you.",
  delivered: "Choose it once it has arrived. Cash on delivery is then marked paid.",
  cancelled: "Final. Money already paid is not sent back for you.",
  refunded: "Final. Sends no money: refund your buyer first.",
};

/** Where the owner's Razorpay / Stripe dashboard must send payment updates, or "" when this server doesn't tell us. */
export function paymentWebhookUrl(provider, providerView, billing) {
  const direct = providerView?.webhookUrls?.[provider];
  if (direct) return direct;
  // The hosted platform's signed pay-again link already carries its public API address and this shop's id.
  const link = billing?.payUrl || billing?.autoRenewUrl || "";
  const m = /^(https?:\/\/[^/?#]+)\/api\/platform\/renew\?t=([A-Za-z0-9_-]{4,60})\./.exec(link);
  return m ? `${m[1]}/webhooks/tenant-payments/${m[2]}/${provider}` : "";
}

const STATUS_TEXT = {
  awaiting_payment: "is waiting for your payment",
  pending: "has been received",
  paid: "is confirmed, we have received your payment",
  processing: "is being packed",
  shipped: "has been shipped",
  delivered: "has been delivered",
  cancelled: "has been cancelled",
  refunded: "has been refunded",
};

/** Strip control characters and keep short, so the prefilled message can't carry anything odd. */
export const cleanText = (v, max = 80) => String(v || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export function statusMessage(order, storeName) {
  const name = cleanText(order?.address?.fullName, 40);
  const num = cleanText(order?.number, 20);
  const store = cleanText(storeName, 40) || "our store";
  const what = STATUS_TEXT[order?.status] || `is now ${cleanText(String(order?.status || "").replace(/_/g, " "), 20)}`;
  return `Hi${name ? ` ${name}` : ""}, your order #${num} from ${store} ${what}. Thank you!`;
}

/** wa.me link to the customer's phone with a prefilled status message; "" when the phone has no usable number. */
export function whatsappReplyLink(order, storeName) {
  const phone = digitsOnly(order?.address?.phone);
  if (!isWhatsappNumber(phone) && !/^\d{10}$/.test(phone)) return "";
  // 10 digits = a local Indian mobile number without country code
  const full = phone.length === 10 ? `91${phone}` : phone;
  return waLink(full, statusMessage(order, storeName));
}
