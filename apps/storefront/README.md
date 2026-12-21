# @looq-store/storefront

Customer storefront. React 18 + Vite + Tailwind, plain JSX, static build.

* Browse without signing in (cart and wishlist are local). Sign-in only for hosted checkout.
* Responsive grid 2 to 6 columns, infinite scroll, one `FilterPanel` (multi-select with Apply), sticky search/filter that adapts to phone, tablet, laptop and 27" screens.
* Backends: looq platform server (default) or Medusa v2 (`VITE_COMMERCE_BACKEND=medusa`), chosen from `/api/tenant/public`.
* Checkout modes: hosted, chat (WhatsApp/Telegram), own payment provider.
* Owner pages from config (`/p/:key`), theme, favicon, ads (consent gated, never on checkout), AI shopping assistant.
* "Powered by looq" badge is always shown (`src/components/PoweredBy.jsx`).

```sh
npm run dev -w @looq-store/storefront     # :5173, proxy /api /img /store /webhooks -> :5100
npm run build -w @looq-store/storefront
```
Env: see `.env.example`. Deploy notes: `DEPLOY.md`.
