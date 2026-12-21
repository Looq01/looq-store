/* Helpers for the Order modes page and the Orders page (chat / UPI / link orders). Pure functions. */

export const CHAT_PLACEHOLDERS = [
  { key: "store_name", label: "Store name" },
  { key: "order_ref", label: "Order ref" },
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
export function sampleChatData(storeName, siteUrl, collect) {
  const base = (siteUrl || "https://yourstore.example").replace(/\/+$/, "");
  const on = (k, v) => (collect?.[k] === "off" ? "" : v);
  return {
    store_name: storeName || "Your Store",
    order_ref: "LQ-7K3M9P",
    items: "2 x Cotton tee (M) - ₹1,598\n1 x Canvas cap - ₹499",
    total: "₹2,097",
    customer_name: on("name", "Asha Verma"),
    customer_phone: on("phone", "+91 98765 43210"),
    customer_address: on("address", "12 MG Road, Bengaluru 560001"),
    note: on("note", "Please call before delivery"),
    order_link: `${base}/o#eyJsIjpb...`,
  };
}

/** Fill {{placeholders}}. Lines like "Note: {{note}}" whose value is empty are dropped, as the storefront does for fields that are switched off. */
export function renderTemplate(template, data) {
  return String(template || "")
    .split("\n")
    .map((line) => {
      const had = /\{\{\s*[a-z_]+\s*\}\}/.test(line);
      const out = line.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, k) => (k in data ? data[k] : m));
      if (had && (!out.trim() || /:\s*$/.test(out))) return null;
      return out;
    })
    .filter((l) => l !== null)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/* ---------- Orders page helpers ---------- */
export const OFF_PLATFORM_METHODS = ["chat", "upi", "link"];
export const PAYMENT_LABELS = { cod: "COD", mock: "Card (demo)", razorpay: "Razorpay", chat: "Chat order", upi: "UPI", link: "Payment link", stripe: "Stripe" };
export const paymentLabel = (m) => PAYMENT_LABELS[m] || String(m || "").toUpperCase();
export const isOffPlatform = (o) => OFF_PLATFORM_METHODS.includes(o?.paymentMethod);

/** Statuses an owner can set on chat / UPI / link orders. */
export const OWNER_STATUSES = ["paid", "processing", "shipped", "delivered", "cancelled"];
export const statusLabel = (s) => { const t = String(s || "").replace(/_/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); };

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
