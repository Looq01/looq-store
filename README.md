# looq store

**An online shop for people who don't build websites.** Keep your products in a Google Sheet, the way you already do. looq turns that sheet into a fast shop that works well on phones, with an AI helper that answers your customers and gets their orders ready. No server to rent and no code to write.

<p align="center">
  <img src="docs/screenshots/storefront-home.jpg" alt="A looq store on desktop" width="100%">
</p>

## Why this exists

Most small sellers, like the kurta shop down the road, the home baker or the saree reseller on WhatsApp, run their business from a phone and a spreadsheet. The big shop builders expect them to become web designers, pay per order and learn a dashboard full of jargon. Most of them never get online.

looq store is built the other way round:

- **Start from what you already have.** Connect a Google Sheet (or Excel or CSV) and your shop is live. Change a price in the sheet and the shop changes too.
- **AI does the busy work.** The shop assistant answers questions like "do you have this in blue under ₹2,000?" using your real products, fills the cart and writes the order message. It never takes money on its own: the customer always taps the last button.
- **Orders the way you already work.** Take orders on WhatsApp or Telegram, by cash on delivery, or through your own Razorpay, Stripe or UPI. looq never holds your money.
- **Words a shop owner understands.** "Browser tab icon", not "favicon". "Product ID", not "handle".
- **Open source, forever.** Read it, run it yourself, change it. AGPL-3.0.

### Where it's going

We want this to be an **AI-first shop**: one where the AI runs the day-to-day and the owner only steps in when it matters.

| | Today | Next |
|---|---|---|
| Your products | Google Sheets, Excel, CSV, Medusa | Tally and other accounting and billing software |
| Customer questions | AI shop assistant, grounded in your catalogue | AI that replies on WhatsApp and Telegram for you |
| Orders | Chat orders, hosted checkout, your own payment provider | AI that tracks orders and sends updates on its own |
| Other AIs | Read-only [MCP](https://modelcontextprotocol.io) endpoint: any AI agent can search your shop and prepare a cart | Agents that place orders under the rules you set |
| Product photos | Upload or link your photos | Turn one phone photo into clean product images with AI |

This is a small gesture towards the sellers who have never had tools like this. If you want to help, see [CONTRIBUTING.md](CONTRIBUTING.md): the list of open work is there.

## See it

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/phone-home.jpg" alt="Shop home on a phone"></td>
    <td width="33%"><img src="docs/screenshots/phone-product.jpg" alt="Product page on a phone"></td>
    <td width="33%"><img src="docs/screenshots/phone-ai.jpg" alt="AI shop assistant answering with real products"></td>
  </tr>
  <tr>
    <td align="center">Your shop on a phone</td>
    <td align="center">Product page</td>
    <td align="center">AI assistant, answering from your real products</td>
  </tr>
</table>

<img src="docs/screenshots/storefront-listing.jpg" alt="Category page with filters" width="100%">

<p align="center"><em>Category pages show the matches first, then keep going with the rest of the shop.</em></p>

**The owner's side (admin)**

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin-dashboard.jpg" alt="Admin dashboard"></td>
    <td width="50%"><img src="docs/screenshots/admin-looks.jpg" alt="Ready-made looks for the shop"></td>
  </tr>
  <tr>
    <td align="center">Orders and sales at a glance</td>
    <td align="center">Pick a ready-made look, or set your own colours, fonts and corners</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin-order-message.jpg" alt="Order message builder"></td>
    <td width="50%"><img src="docs/screenshots/admin-map-columns.jpg" alt="Matching sheet columns to product fields"></td>
  </tr>
  <tr>
    <td align="center">Choose what the WhatsApp order message says, with a live sample</td>
    <td align="center">Tell looq which sheet column is the price, the photo and so on</td>
  </tr>
</table>

## How it fits together

```mermaid
flowchart LR
  subgraph Customer
    SF[Storefront<br/>React, static]
  end
  subgraph Owner
    AD[Admin<br/>React, static]
    SH[(Google Sheet<br/>Excel, CSV)]
  end
  subgraph Server[looq-store-server]
    API[API: tenant, auth,<br/>catalogue, orders]
    AI[AI assistant<br/>any OpenAI-compatible provider]
    MCP[MCP endpoint]
  end
  AG[Other AI agents] -->|search, prepare cart| MCP
  SF -->|/api| API
  SF --> AI
  AD -->|/api/admin| API
  SH -->|read only| API
  API --> DB[(D1 or SQLite)]
  SF -.->|chat order| WA[WhatsApp / Telegram]
```

This repo holds everything people see. The server is a separate repo, [`looq-store-server`](https://github.com/Looq01/looq-store-server).

```
apps/storefront   the shop customers use
apps/admin        the owner's admin: products, orders, looks, order messages, ads, integrations
apps/site         the marketing site
packages/shared   @looq-store/shared: API contract, validation, design tokens, UI kit
docs/             api.md, SECURITY.md, deploy-cloudflare.md, pricing.md
docker/           Dockerfile and nginx config for the one-command setup
```

The apps only import `@looq-store/shared` and talk to the server over HTTP. They never import each other.

## Run it

### One command (Docker)

```sh
docker compose up --build
```

This builds the server straight from its GitHub repo, plus the storefront, the admin and the site, and starts them with demo data:

| | |
|---|---|
| Storefront | http://localhost:5173 |
| Admin | http://localhost:5174 (first run asks for the admin key: `local-admin-key-change-me`) |
| Marketing site | http://localhost:5175 |
| API | http://localhost:5100/api/health |

To work on a local copy of the server, set `SERVER_CONTEXT=../looq-store-server`. To switch on the AI assistant, set `AI_PROVIDER`, `AI_API_KEY` and `AI_MODEL` (OpenAI, OpenRouter, Groq, Together or any OpenAI-compatible API). Without them a built-in demo assistant answers.

### For development

```sh
npm install
# in ../looq-store-server:  npm install && npm run dev   (port 5100, demo data)
npm run dev:storefront   # http://localhost:5173
npm run dev:admin        # http://localhost:5174
npm run dev:site         # http://localhost:5175
```

| Script | What |
|---|---|
| `dev:storefront`, `dev:admin`, `dev:site` | Vite dev servers |
| `build` | static builds into `apps/*/dist` |
| `deploy:cf` | deploy to Cloudflare (see below) |

## How a shop takes orders

Each shop picks one or more ways in Admin > Settings > Orders:

1. **Chat order.** "Place order" writes the message and opens WhatsApp or Telegram. Works fully in the browser. The customer gets a link to their order summary. The seller handles payment and delivery.
2. **Hosted checkout.** Cash on delivery, card or Razorpay through the platform server.
3. **Your own payment provider.** Your Razorpay, Stripe, UPI or a payment link. Only public keys reach the browser; secrets stay encrypted on the server.

## Deploy

Everything runs on Cloudflare, with no server to rent: the apps as static Workers, the API on Workers with D1 and KV. Step by step, for non-experts: [docs/deploy-cloudflare.md](docs/deploy-cloudflare.md). Each app also ships config for Vercel and Netlify (`apps/*/DEPLOY.md`).

The hosted service gives every shop its own address, like `yourshop.looqstore.com`, for ₹199 a month ([docs/pricing.md](docs/pricing.md)). Self-hosting is free and is also how you use your own domain.

## Status

Early, and honest about it. The storefront, admin and site run end to end against the server's demo data and are checked on phone and desktop. The Google Sheets, Medusa and Telegram integrations are tested with mocks only; Razorpay has taken real payments in production. The hosted service at looqstore.com runs on Cloudflare as four Workers: `looq-site`, `looq-storefront`, `looq-admin` and `looq-store-api`.

## License

[GNU AGPL-3.0](LICENSE). You can read, run, change and self-host it. If you run a changed version as a service for others, you must publish your changes under the same licence.


The licence covers the code, not the name. **looq store**, the logo and
looqstore.com are not licensed with it: fork it freely, but call your fork
something else. See [TRADEMARK.md](TRADEMARK.md).
