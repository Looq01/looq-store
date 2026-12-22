import { useEffect } from "react";
import { ArrowLeft } from "@phosphor-icons/react";

const UPDATED = "22 December 2026";
const CONTACT = "support@looqstore.com";

const PRIVACY = [
  ["Who we are", [
    "looq store (looqstore.com) is an online shop builder for small sellers. A seller connects a Google Sheet, Excel or CSV file and gets a shop at a looqstore.com address, an admin to run it, and an AI assistant that helps shoppers. The software is open source under the AGPL-3.0 licence.",
    `Questions about this policy: ${CONTACT}.`,
  ]],
  ["What we collect", [
    "Shop owners: your name, email address and a securely hashed password (we never store the password itself). If you sign in with Google, we receive your name, email address and profile picture from Google. Nothing else.",
    "Shop settings and products: the shop name, look, pages and the product list read from the sheet or file you connect.",
    "Shoppers: when you place an order, the details you type (name, phone, address, note) and the items in your cart go to the shop you are buying from. If you create an account on a shop, we store your name, email and a hashed password.",
    "Technical data: your IP address and basic request details, kept briefly for security (for example, to stop repeated failed sign-ins).",
  ]],
  ["Google Sheets", [
    "If a shop owner connects a Google Sheet, looq store reads the products from that sheet. Owners share the sheet with our service account; we only see sheets that are shared with it. We write only to separate tabs that start with looq_ (for example looq_orders), so your own columns are never changed.",
    "The owner can stop this at any time by removing the service account from the sheet's sharing settings.",
  ]],
  ["Use of Google user data (Limited Use)", [
    "looq store's use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.",
    "We use Google sign-in data only to create and sign in to your account, and Google Sheets data only to show and update the products and orders of the shop that connected it. We do not sell it, we do not use it for advertising, and we do not use it to train AI models. People cannot read it except when you ask us for help, for security reasons, or when the law requires it.",
  ]],
  ["The AI assistant", [
    "When a shopper uses the assistant, their message and the product information needed to answer it are sent to the AI provider the shop uses. Please don't type personal details into the chat. The assistant can prepare a cart, but it never pays or sends an order on its own.",
  ]],
  ["Cookies", [
    "We use cookies that are needed for sign-in and for the cart. Partner ads, if a shop turns them on, only load after you agree in the cookie banner, and you can change your choice from Cookie settings at any time.",
  ]],
  ["Who we share data with", [
    "The shop you buy from (it needs your order details to deliver), and the services that run looq store: Cloudflare (hosting), Google (sign-in and Sheets, if used) and the AI provider the shop chooses. We do not sell personal data.",
  ]],
  ["How long we keep it", [
    "Account and shop data are kept while the account exists. Orders are kept so shops can handle returns and their records. Security logs are kept for a short time. When a shop owner deletes their account, we delete its data within 30 days, except where the law requires us to keep it.",
  ]],
  ["Your choices", [
    `You can ask to see, correct or delete your data by writing to ${CONTACT}. Shoppers can also ask the shop they bought from.`,
  ]],
  ["Changes", [
    "If we change this policy, we will update the date at the top of this page.",
  ]],
];

const TERMS = [
  ["The service", [
    "looq store lets you run an online shop from a Google Sheet, Excel or CSV file, at an address like yourshop.looqstore.com. The hosted service is run from India. The software itself is open source (AGPL-3.0): you may also run it yourself on your own domain.",
  ]],
  ["Your account", [
    "You are responsible for keeping your sign-in details safe and for what happens in your shop. You must be old enough to enter a contract where you live.",
  ]],
  ["Your shop", [
    "You own your products, photos and content. You give us permission to show them so your shop works. You must have the right to sell what you list, follow the law (including consumer, tax and data protection law), and describe products honestly.",
    "You may not use looq store for anything illegal, harmful, misleading or that infringes others' rights. We may suspend a shop that does.",
  ]],
  ["Orders and payment", [
    "Sales are between the shop and the shopper. With chat orders and your own payment provider, looq store never handles the money: you agree payment and delivery with your customer directly. You are responsible for delivery, returns and refunds.",
  ]],
  ["The AI assistant", [
    "The assistant suggests products from your catalogue and can prepare a cart and an order message. It can make mistakes, so shoppers should check details on the product page. It never pays or places an order on its own.",
  ]],
  ["Price", [
    "Prices are shown on looqstore.com. If we change a price for the hosted plan, we will tell you before it applies to you.",
  ]],
  ["Availability", [
    "We work to keep looq store running, but it is provided as is and we can't promise it will never be interrupted. Keep your own copy of your sheet: it stays yours and in your Google account.",
  ]],
  ["Liability", [
    "To the extent the law allows, we are not liable for indirect losses or lost profits, and our total liability is limited to what you paid us in the last 12 months.",
  ]],
  ["Ending", [
    "You can stop using looq store at any time. We may end or suspend accounts that break these terms.",
  ]],
  ["Contact", [
    `Questions about these terms: ${CONTACT}.`,
  ]],
];

export const LEGAL_PATHS = { "/privacy": "privacy", "/terms": "terms" };

export default function Legal({ page }) {
  const privacy = page === "privacy";
  const title = privacy ? "Privacy policy" : "Terms of service";
  const sections = privacy ? PRIVACY : TERMS;
  useEffect(() => { document.title = `${title} · looq store`; window.scrollTo(0, 0); }, [title]);
  return (
    <div className="min-h-screen bg-bg font-inter text-ink">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
          <a href="/" className="text-[20px] font-extrabold tracking-[-0.04em] text-ink">looq<span className="text-accent">.</span> <span className="font-semibold text-ink-muted">store</span></a>
          <a href="/" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink-muted hover:text-ink"><ArrowLeft size={16} /> Back to home</a>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
        <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent">Legal</p>
        <h1 className="mt-2 text-[36px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[44px]">{title}</h1>
        <p className="mt-3 text-[15px] text-ink-muted">Last updated {UPDATED}. Written in plain words on purpose.</p>
        <nav aria-label="On this page" className="mt-8 rounded-[16px] border border-border bg-white p-5">
          <p className="text-label font-semibold">On this page</p>
          <ol className="mt-3 grid gap-1.5 text-[14px] text-ink-muted sm:grid-cols-2">
            {sections.map(([h], i) => <li key={h}><a href={`#s${i}`} className="hover:text-ink">{i + 1}. {h}</a></li>)}
          </ol>
        </nav>
        {sections.map(([h, paras], i) => (
          <section key={h} id={`s${i}`} className="mt-10 scroll-mt-6">
            <h2 className="text-[22px] font-extrabold tracking-[-0.02em]">{i + 1}. {h}</h2>
            {paras.map((t) => <p key={t.slice(0, 40)} className="mt-3 text-[16px] leading-7 text-ink-muted">{t}</p>)}
          </section>
        ))}
        <p className="mt-14 border-t border-border pt-6 text-[14px] text-ink-muted">
          {privacy ? <>See also our <a href="/terms" className="font-semibold text-ink underline underline-offset-2">Terms of service</a>.</> : <>See also our <a href="/privacy" className="font-semibold text-ink underline underline-offset-2">Privacy policy</a>.</>}
        </p>
      </main>
    </div>
  );
}
