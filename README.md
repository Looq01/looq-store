# looq-store

Frontends for looq stores: a fast, mobile-first **storefront** and a store-owner **admin**, plus the shared design system and API contract. The platform server is a separate repo: [`looq-store-server`](https://github.com/Mayank06711/looq-store-server). Store owners never run a server.

```
apps/storefront   customer storefront (React + Vite, static build)
apps/admin        store admin: source, mapping, orders, branding, ads, integrations
packages/shared   @looq-store/shared: types and contract, validation, design tokens, UI kit
docs/             api.md (HTTP contract), SECURITY.md
```

Both apps import only `@looq-store/shared` and talk to the server over HTTP (`VITE_STORE_API_URL`). They never import each other.

## Quick start

```sh
npm install
# terminal 1: the server (../looq-store-server): NODE_ENV=development DEFAULT_TENANT=demo DEFAULT_SOURCE=demo node dist/entry/node.js   (port 5100)
npm run dev:storefront   # http://localhost:5173  (proxies /api to :5100)
npm run dev:admin        # http://localhost:5174
npm run dev:site         # http://localhost:5175  (marketing landing page, static)
```
First admin: open the admin, the first-run screen creates the owner with the server's one-time `ADMIN_KEY`.

| Script | What |
|---|---|
| `dev:storefront`, `dev:admin` | Vite dev servers |
| `build:storefront`, `build:admin`, `build` | static builds into `apps/*/dist` |

## How a store takes orders

Each store picks one or more **order modes** in Admin > Settings > Orders (`docs/api.md`, section v5):

1. **Hosted checkout**: cash on delivery, card, Razorpay through the platform server. The only mode for Medusa stores.
2. **Chat order**: "Place order" builds a message and opens WhatsApp (or Telegram). Built entirely in the browser, works without our server. The shopper gets a shareable summary link (`/o#...`, cart encoded in the URL). The seller handles payment and delivery. looq never touches the money.
3. **Own payment provider**: the owner's Razorpay, Stripe, UPI or payment link. Only publishable keys in the browser; secrets live encrypted on the platform server.

The AI shopping assistant can prepare a cart and the order message but never sends or pays: the shopper taps the button.

## Branding

Admin > Branding: name, logo, favicon, curated accent colours (contrast checked), theme, Markdown pages (terms, privacy, shipping, returns, about, contact, FAQ) with `{{store_name}}` placeholders. A **"Powered by looq"** badge is always rendered by the storefront (`whiteLabel` is server-controlled, a possible future paid option).

## Deploy

Static builds, no secrets in the client. Each app ships `_headers`, `_redirects`, `vercel.json`, `netlify.toml` (SPA fallback, CSP, cache rules). Set `VITE_STORE_API_URL` at build time and replace the `example.com` placeholders in the headers. See `apps/*/DEPLOY.md` and `docs/SECURITY.md`.

**Cloudflare (recommended, no server to rent):** ready-made Worker configs and one-command deploys, `npm run deploy:cf`. Step-by-step: [docs/deploy-cloudflare.md](docs/deploy-cloudflare.md).

## Marketing site

The landing/marketing site is not in this repo yet. It should live in `apps/site` and reuse `@looq-store/shared/tailwind-preset`, `@looq-store/shared/styles.css` and the UI kit in `packages/shared/src/ui` (`@looq-store/shared/ui`).

## Roadmap: multi-store hosting

A self-serve builder where an owner connects a sheet, picks colours and publishes at `<store>.<our-domain>` for ₹299/month + GST (₹2,999/year), with no fee per order. See [docs/pricing.md](docs/pricing.md) for the cost model. The apps already resolve their tenant from the host/API (`/api/tenant/public`), so the same build serves many stores. Not built: billing, builder UI, custom domains.

## Status

Built and type/bundle-checked. The UI has **not** been exercised in a real browser session by the authors of this code; Medusa and Google Sheets integrations have never run against real accounts.

## License

Open source under the [GNU AGPL-3.0](LICENSE). You can read, run, change and self-host it. If you run a modified version as a service for others, you must publish your changes under the same license.

Self-hosting is also how you use your own domain: the hosted service gives every store a looq subdomain (for example `yourstore.looq.app`).
