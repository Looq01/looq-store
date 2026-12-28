// The FAQ, as plain data. The visible FAQ section (Faq.jsx), the FAQPage JSON-LD, llms.txt and the no-JavaScript fallback all read this.
export const FAQ_CATEGORIES = [
  { key: "start", label: "Getting started" },
  { key: "orders", label: "Orders & payments" },
  { key: "ai", label: "AI" },
  { key: "hosting", label: "Hosting & pricing" },
  { key: "oss", label: "Open source" },
];

export const FAQ = [
  { cat: "start", q: "How do I sign up?", a: "Tap Get started, choose your store name and a shop address, then add your name, email and a password. Next you pay ₹199/month + GST to open your shop. You get yourname.looqstore.com for your shop and yourname-admin.looqstore.com for the admin, ready in a minute. Then add your products from the admin: connect a Google Sheet, upload an Excel or CSV file, link your Medusa store, or add them by hand." },
  { cat: "start", q: "Which product sources work?", a: "A Google Sheet, an Excel (.xlsx) file, a CSV file, an existing Medusa backend, or products you add directly in the admin. Google Sheet is the most popular, but you do not need one." },
  { cat: "start", q: "Does looq change my sheet or file?", a: "Your product tabs and files are only read, never edited. With a Google Sheet, orders can be saved to a separate Orders tab so you see everything in one place." },
  { cat: "start", q: "What if my columns are messy?", a: "For sheets, Excel and CSV files, looq maps your columns for you and asks you to confirm anything it isn't sure about. If you rename or remove a column later, it flags it instead of breaking your shop." },
  { cat: "start", q: "I already run Medusa. Can I use it?", a: "Yes. Point looq store at your Medusa backend and you get the storefront, the AI assistant and the order modes on top of it." },
  { cat: "orders", q: "Do I need a payment gateway?", a: "No. By default Buy now sends the order with the product, its link and the address to your WhatsApp or Telegram, and you agree on payment there. You can add your own UPI QR, or connect your own Stripe or Razorpay keys for full checkout." },
  { cat: "orders", q: "Do you take a cut of my orders?", a: "Never. Payments go straight from your customer to you, and there is no fee per order." },
  { cat: "ai", q: "Does the AI need an API key?", a: "No. A built-in demo engine works out of the box. Add your own model key when you want full answers. It only shows real products from your catalogue and can never complete a payment." },
  { cat: "ai", q: "Is my data safe?", a: "Your products stay in your own sheet, file or Medusa store, passwords are stored hashed, and we never sell data or use it to train AI models. Read the details in our Privacy policy at looqstore.com/privacy." },
  { cat: "hosting", q: "Can I use my own domain?", a: "On the hosted version every store gets a looq subdomain, like yourname.looqstore.com. To use your own domain, self-host looq store (it's open source) and point your domain at it." },
  { cat: "hosting", q: "Why ₹199, and what if I sell a lot?", a: "The price covers hosting, HTTPS and the AI assistant with room to spare, so it stays flat. We never take a cut of your orders. If your shop needs more than 1,000 AI replies a month, or you run several shops, write to us and we'll sort it out." },
  { cat: "hosting", q: "Is there a free trial?", a: "No. Try everything first on the live demo shop and admin. The hosted plan is ₹199 a month plus GST, and you can cancel any time. Or self-host looq store for free. If something isn't right, talk to us through the Contact us form (topic: Sales & pricing)." },
  { cat: "hosting", q: "Can I cancel?", a: "Yes, any time. There's no contract and no cancellation fee. Your products live in your own sheet, file or Medusa store, so you keep everything." },
  { cat: "oss", q: "What does AGPL-3.0 mean for me?", a: "You can use, change and self-host it for free. If you offer a modified version to others over a network, you share those changes under the same licence." },
  { cat: "oss", q: "Can I self-host it?", a: "Yes. The storefront, the admin and the server are all open source. Follow the setup guide on GitHub, put it on your own domain, and you pay us nothing." },
];

