// Plain facts about looq store, in one place. The visible sections, the JSON-LD, llms.txt and llms-full.txt all read from here
// so the page and what machines are told can't drift apart. No JSX, no browser APIs: node scripts import it through the SSR bundle.
import { GITHUB_SERVER_URL, GITHUB_URL, SIGNUP_URL } from "./lib";

export const ORIGIN = "https://looqstore.com";
export const SITE_NAME = "looq store";
export const TAGLINE = "Your Google Sheet is now your store.";
export const LICENSE_URL = "https://www.gnu.org/licenses/agpl-3.0.html";
export const PRICE_HOSTED_INR = 219;

/** One plain-text sentence that says what the product is. Shown on the home page and reused in JSON-LD and llms.txt. */
export const DEFINITION =
  "looq store is an open-source (AGPL-3.0) shop builder for small sellers, made in India. It turns a Google Sheet, Excel file or CSV into an online store at yourshop.looqstore.com, sends each order to the seller's WhatsApp or Telegram, and includes an AI shopping assistant. The hosted plan costs ₹219 a month plus GST; self-hosting it is free.";

export const SUMMARY =
  "Open-source shop builder for small sellers in India. Turn a Google Sheet, Excel file or CSV into an online store at yourshop.looqstore.com. Orders go to WhatsApp or Telegram, or to your own UPI QR or payment gateway. Includes an AI shopping assistant.";

export const HOME_DESCRIPTION = "Open-source shop builder for small sellers in India. Turn a Google Sheet into a store with orders on WhatsApp and an AI assistant. ₹219/month, or self-host free.";

export const HOW_STEPS = [
  { n: "01", title: "Connect your sheet", text: "Sign in with Google and pick your product sheet, or upload Excel or CSV. looq maps your columns, cleans prices and sizes, and never edits your product tabs." },
  { n: "02", title: "Make it yours", text: "Add your name, logo and colour, pick a home layout, and claim yourname.looqstore.com. HTTPS is on from the first minute." },
  { n: "03", title: "Start taking orders", text: "Shoppers browse, ask the AI, tap Buy now and send the order to your WhatsApp or Telegram. Each order is saved back to your sheet." },
];

export const AI_POINTS = [
  ["Only real products", "Every product it shows is checked against your catalogue."],
  ["Never takes payment", "The final Pay is always a person's click."],
  ["Works without an API key", "A built-in demo engine runs until you add your own model."],
];

export const OSS_POINTS = [
  ["Your own domain", "When you self-host, point any domain at it."],
  ["Runs anywhere", "Cloudflare Workers, or plain Node on any server."],
  ["Your data, your sheet", "Products stay in your Google Sheet, Excel or Medusa."],
  ["Fork it", "Change anything. Keep changes open under the AGPL."],
];

export const PLANS = [
  { name: "Hosted", price: "₹219", per: "a month", note: "+ GST. Cancel any time.", cta: "Start free", href: SIGNUP_URL, featured: true, items: ["yourname.looqstore.com with HTTPS", "Unlimited products", "1,000 AI replies a month", "All order modes (WhatsApp, Telegram, UPI QR, your own gateway)", "Nothing to run or update", "No fee per order ever"] },
  { name: "Self-host", price: "Free", per: "open source", note: "AGPL-3.0. You deploy it yourself, on your own domain.", cta: "Read the setup guide", href: GITHUB_URL, external: true, items: ["Your own domain", "Every feature, no limits", "Google Sheet, Excel, CSV or Medusa", "You run the server"] },
];

export const REPOS = [
  { name: "looq-store (storefront and admin)", url: GITHUB_URL },
  { name: "looq-store-server (platform server)", url: GITHUB_SERVER_URL },
];
export const SELF_HOST_GUIDE_URL = `${GITHUB_SERVER_URL}/blob/main/docs/deploy-cloudflare.md`;

/** Short summaries of the legal pages for llms-full.txt (the full text lives on /privacy and /terms). */
export const LEGAL_SUMMARIES = {
  privacy: "looq store collects the account details sellers give us (name, email, a hashed password), their shop settings and the orders placed through it. If a seller connects Google, it reads the product rows of the chosen Google Sheet and writes orders only to separate tabs it creates (looq_ ones); it never changes the seller's own columns. We do not sell data, do not use Google data for ads or profiles, and do not use data to train AI models. Security logs are deleted after 30 days, and account data within 30 days of a deletion request to support@looqstore.com.",
  terms: "Sellers own their products and content and are responsible for what they sell and for following the law. Sales are between the seller and the shopper; looq store does not handle the money for chat orders or a seller's own payment provider. The AI assistant can make mistakes and never takes payment. Either side can end the service at any time.",
};
