/** Privacy policy and terms text. Plain data (no JSX) so scripts/prerender-legal.mjs can write them into static HTML too:
 * Google's OAuth verification reads the raw page and does not run our JavaScript. */
export const UPDATED = "27 December 2026";
export const CONTACT = "support@looqstore.com";

export const PRIVACY = [
  ["Who we are", [
    "looq store (https://looqstore.com) is an online shop builder for small sellers. A seller gets a shop at an address like yourshop.looqstore.com, an admin to run it, and an AI assistant that helps shoppers find products. Products can come from a Google Sheet, an Excel or CSV file, or be added in the admin. The software is open source under the AGPL-3.0 licence.",
    "This policy explains what data looq store collects, how we use it, who we share it with, how long we keep it and how you can delete it. It covers looqstore.com, every shop and admin at a looqstore.com address, and the looq store Google app (the \"Sign in with Google\" and Google Sheets connections).",
    `Contact for anything in this policy: ${CONTACT}.`,
  ]],
  ["Data we collect", [
    "Shop owners and their staff: name, email address and a securely hashed password (we never store the password itself), plus the shop name, settings, pages, images and product list you add or connect.",
    "Shoppers: when you place an order, the details you type (name, phone, delivery address, note) and the items in your cart go to the shop you are buying from. If you create an account on a shop, we store your name, email address and a hashed password.",
    "Technical data: IP address, browser type and the time of each request, kept briefly for security, for example to block repeated failed sign-ins.",
  ]],
  ["Google user data we access", [
    "Sign in with Google: if you choose it, Google shares your name, email address and profile picture with us (the openid, email and profile scopes). We use them only to create your account and sign you in. We do not receive your Google password.",
    "Google Sheets: if a shop owner connects a Google Sheet, looq store reads the product rows of that one sheet, and writes new orders only to separate tabs whose names start with looq_ (for example looq_orders). We never change your own columns. We get access in one of two ways, both chosen by the owner: by sharing the sheet with our service account email, or by picking the file in Google's file picker (the drive.file scope, which only covers files you pick or that looq store created). We cannot see any other file in your Google Drive.",
    "We do not access Gmail, Contacts, Calendar, or any Google data other than what is listed here.",
  ]],
  ["How we use Google user data", [
    "Sign-in data is used only to create your account, sign you in and show your name in the admin. Sheet data is used only to show the products in your shop, keep stock up to date, and save your orders back to your sheet.",
    "We do not sell Google user data. We do not use it for advertising, we do not use it to build profiles, and we do not use it to train AI models (ours or anyone else's). We do not transfer it to anyone except as needed to run the features above, to comply with the law, or as part of a merger with notice to you.",
    "No person at looq store reads your Google data, unless you ask us for help and agree to it, it is needed to investigate abuse or a security problem, or the law requires it.",
  ]],
  ["Limited Use", [
    "looq store's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy (https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements.",
  ]],
  ["How we store and protect data", [
    "Data is stored with Cloudflare (our hosting provider) and encrypted in transit with HTTPS. Passwords are hashed, sign-in sessions use secure cookies, and access tokens from Google are stored encrypted and used only by our server. Each shop's data is kept separate from every other shop's.",
  ]],
  ["The AI assistant", [
    "When a shopper uses a shop's assistant, their message and the product details needed to answer it are sent to the AI provider that runs the assistant. Google user data is never sent to the AI provider. Please don't type personal details into the chat. The assistant can prepare a cart, but it never pays or sends an order on its own.",
  ]],
  ["Cookies", [
    "We use cookies needed for sign-in and for the cart. Partner ads, if a shop turns them on, only load after you agree in the cookie banner, and you can change your choice from Cookie settings at any time.",
  ]],
  ["Visit counts on looqstore.com", [
    "We count visits to looqstore.com and clicks on its buttons ourselves, with no third-party analytics and no cookies, and we save nothing on your device for this. For each visit we record the page, the site you came from, your country and whether the visit looks automated.",
    "To count a person once a day, we turn the IP address and browser type into a scrambled code using a random key that changes every day. The old key is deleted, so the code cannot be followed from one day to the next. The IP address itself is not saved with these records, which are deleted after 400 days.",
  ]],
  ["Who we share data with", [
    "The shop you buy from (it needs your order details to deliver). The services that run looq store, only for that purpose: Cloudflare (hosting and storage), Google (sign-in and Sheets, if you use them), the AI provider behind the assistant (shopper chat messages only) and, when you pay for a hosted plan, the payment provider that takes that payment (Razorpay or Dodo Payments). We never see or store your full card number. We do not sell personal data to anyone.",
  ]],
  ["How long we keep data", [
    "Account and shop data are kept while the account exists. Orders are kept so shops can handle returns and their records. Security logs are deleted after 30 days. When a shop owner deletes their shop or account, we delete its data, including any Google data, within 30 days, except where the law requires us to keep it.",
  ]],
  ["How to delete your data or remove Google access", [
    `Write to ${CONTACT} from the email of your account and we will delete your account and its data within 30 days. Shoppers can also ask the shop they bought from.`,
    "You can remove looq store's access to your Google account at any time at https://myaccount.google.com/permissions, and stop sheet access by removing our service account from the sheet's sharing settings. Removing access stops all future reads; ask us to delete what we already stored.",
  ]],
  ["Children", [
    "looq store is not meant for children under 13 and we do not knowingly collect their data.",
  ]],
  ["Changes", [
    "If we change this policy, we will update the date at the top of this page and tell shop owners by email before a material change applies.",
  ]],
];

export const TERMS = [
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
  ["Payments, cancellation and refunds", [
    "The hosted plan is billed monthly in advance, through Razorpay or Dodo Payments depending on the checkout you are offered. Where Dodo Payments takes the payment, Dodo is the merchant of record: Dodo processes it and appears as the seller on your receipt. The first month is a one-time payment by card, UPI or QR, and it opens your shop. Automatic renewal by card mandate or UPI AutoPay is optional and is set up after that first payment; if you do not set it up we email you a payment link before each month is due. Prices are shown on looqstore.com. The price is the whole price and no tax is added to it.",
    "You can cancel at any time from Plan & billing in the admin. Your shop stays open until the end of the month you have paid for, and you are not charged again.",
    `Payments are non-refundable. If something went wrong, write to us within 7 days of your first payment and we will review it case by case. This is not a guarantee of a refund. Write through the Contact us form (topic: Sales & pricing) or to ${CONTACT}. If we approve a refund, it goes back to the original payment method through whichever provider took it, usually in 5 to 7 working days. Later months are not refunded, except where the law requires it.`,
    "If a charge fails, your shop is paused after a short grace period. Your data is kept, and the shop opens again once the payment goes through.",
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

