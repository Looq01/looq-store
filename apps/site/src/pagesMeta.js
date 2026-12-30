// The standalone pages (each is prerendered to its own HTML file) and the date each page's content last really changed.
// Pure data: routes.js, seo.js, crawl.js and the footer read it. No React, no DOM.

/** sitemap.xml <lastmod> for the home and sign-up pages. Bump by hand when what a visitor reads on them changes. */
export const HOME_UPDATED = "2026-12-27";
export const SIGNUP_UPDATED = "2026-12-27";

export const PAGES = {
  "/pricing": {
    id: "pricing",
    name: "Pricing",
    title: "Pricing: hosted or self-hosted | looq store",
    description: "What looq store costs: ₹199 a month hosted, or free to self-host. How the first payment and renewals work, what is not included, and how to cancel.",
    updated: "2026-12-27",
  },
  "/google-sheets-online-store": {
    id: "sheets",
    name: "Google Sheets online store",
    title: "Google Sheets online store: columns and setup | looq store",
    description: "What your Google Sheet needs to work as an online store: the columns, sizes and photos, how to connect it, what looq reads, and where orders are written.",
    updated: "2026-12-27",
  },
  "/whatsapp-online-store": {
    id: "whatsapp",
    name: "WhatsApp online store",
    title: "Online store with WhatsApp orders: how it works | looq store",
    description: "Follow one order from your shop link to your WhatsApp: what the shopper does, the message you receive, how you get paid, and what is not automated.",
    updated: "2026-12-27",
  },
  "/about": {
    id: "about",
    name: "About",
    title: "About looq store: who builds it",
    description: "looq store is built by a solo founder in India and is open source under AGPL-3.0. What it is, where the code lives, how it is paid for and how to get support.",
    updated: "2026-12-27",
  },
  "/contact": {
    id: "contact",
    name: "Contact",
    title: "Contact looq store support",
    description: "Email support@looqstore.com about your shop, billing, refunds or deleting your data, or use the contact form. What to include so we can help.",
    updated: "2026-12-27",
  },
  "/refunds": {
    id: "refunds",
    name: "Refunds and cancellation",
    title: "Refund and cancellation policy | looq store",
    description: "Cancel the looq store hosted plan at any time. Payments are non-refundable; if something went wrong, write within 7 days of your first payment.",
    updated: "2026-12-27",
  },
};
