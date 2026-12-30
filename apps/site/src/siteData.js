// Plain facts about looq store, in one place. The visible sections, the JSON-LD, llms.txt and llms-full.txt all read from here
// so the page and what machines are told can't drift apart. No JSX, no browser APIs: node scripts import it through the SSR bundle.
import { GITHUB_SERVER_URL, GITHUB_URL, SIGNUP_URL } from "./lib";

export const ORIGIN = "https://looqstore.com";
export const SITE_NAME = "looq store";
/** Where a shop's products can come from. The hero's rotating word, the "Works with" cards, JSON-LD and llms files all read this. */
export const SOURCES = [
  { id: "sheet", word: "Google Sheet", name: "Google Sheet", text: "Connect a sheet. Every row becomes a product, and orders are saved to their own tab." },
  { id: "excel", word: "Excel file", name: "Excel file", text: "Upload an .xlsx file. looq maps your columns and cleans prices and sizes." },
  { id: "csv", word: "CSV", name: "CSV file", text: "Export from anywhere, upload it, and your catalogue is live." },
  { id: "medusa", word: "Medusa store", name: "Medusa store", text: "Already on Medusa? Add the storefront, the AI assistant and the order modes on top." },
  { id: "admin", word: "product list", name: "Added by hand", text: "No file at all? Add your products one by one in the admin." },
];
/** "Google Sheet, Excel file, CSV, Medusa store or product list" */
export const SOURCES_PHRASE = `${SOURCES.slice(0, -1).map((s) => s.word).join(", ")} or ${SOURCES[SOURCES.length - 1].word}`;
export const TAGLINE = `Your ${SOURCES_PHRASE} is now your store.`;
/** The home page <h1>, as it reads in the page text (the word after "your" rotates on screen only). */
export const HERO_HEADLINE = `Turn your ${SOURCES[0].word} into a shop.`;
/** Tools and services it plugs into (the strip under the source cards). */
export const INTEGRATIONS = ["WhatsApp", "Telegram", "UPI", "Stripe", "Razorpay", "Cloudflare Workers", "Node.js", "Any LLM"];
export const WORKS_WITH_TEXT = `${["Google Sheets", "Excel", "CSV", "Medusa", "products added in the admin", ...INTEGRATIONS].slice(0, -1).join(", ")} and any LLM`;

export const LICENSE_URL = "https://www.gnu.org/licenses/agpl-3.0.html";
export const PRICE_HOSTED_INR = 199;

/** One plain-text sentence that says what the product is. Shown on the home page and reused in JSON-LD and llms.txt. */
export const DEFINITION =
  "looq store is an open-source (AGPL-3.0) shop builder for small sellers, made in India. It turns a Google Sheet, Excel file, CSV or Medusa store (or products added in the admin) into an online store at yourshop.looqstore.com, sends each order to the seller's WhatsApp or Telegram, and includes an AI shopping assistant. The hosted plan costs ₹199 a month plus GST; self-hosting it is free.";

export const SUMMARY =
  "Open-source shop builder for small sellers in India. Turn a Google Sheet, Excel file, CSV or Medusa store into an online store at yourshop.looqstore.com. Orders go to WhatsApp or Telegram, or to your own UPI QR or payment gateway. Includes an AI shopping assistant.";

export const HOME_DESCRIPTION = "Create an online store for your Instagram or WhatsApp business in minutes. Add products from a Google Sheet or Excel, get orders on WhatsApp. No coding. ₹199/month + GST.";

export const HOW_STEPS = [
  { n: "01", title: "Add your products", text: "Use your Google Sheet or Excel file, or type products in one by one. Prices and sizes are tidied up for you, and your own sheet is never changed." },
  { n: "02", title: "Set up your shop", text: "Add your shop name, logo and colour. Your shop gets its own secure link: yourname.looqstore.com." },
  { n: "03", title: "Get orders on WhatsApp", text: "Customers browse your shop and tap Buy now. The order and their address come straight to your WhatsApp or Telegram, and can be saved to your sheet too." },
];

export const AI_INTRO = "Shoppers ask in plain words. It answers with real products from your catalogue, filters, compares and adds to the bag.";
export const AI_POINTS = [
  ["Only real products", "Every product it shows is checked against your catalogue."],
  ["Never takes payment", "The final Pay is always a person's click."],
  ["Works without an API key", "A built-in demo engine runs until you add your own model."],
];

export const OSS_POINTS = [
  ["Your own domain", "When you self-host, point any domain at it."],
  ["Runs anywhere", "Cloudflare Workers, or plain Node on any server."],
  ["Your data stays yours", "Products stay in your Google Sheet, Excel file, CSV or Medusa store."],
  ["Fork it", "Change anything. Keep changes open under the AGPL."],
];

export const PLANS = [
  { name: "Hosted", price: "₹199", per: "a month", note: "+ GST. Billed monthly in advance. No free trial. Cancel any time.", cta: "Get started", href: SIGNUP_URL, featured: true, items: ["yourname.looqstore.com with HTTPS", "Unlimited products", "1,000 AI replies a month", "All order modes (WhatsApp, Telegram, UPI QR, your own gateway)", "Nothing to run or update", "No fee per order ever"] },
  { name: "Self-host", price: "Free", per: "open source", note: "AGPL-3.0. You deploy it yourself, on your own domain.", cta: "Read the setup guide", href: GITHUB_URL, external: true, items: ["Your own domain", "Every feature, no limits", "Google Sheet, Excel, CSV, Medusa or the admin", "You run the server"] },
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
