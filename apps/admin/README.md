# @looq-store/admin

Store owner admin. React 18 + Vite + Tailwind, static build.

* Email + password login (first-run bootstrap), roles admin/staff.
* Source: connect Google Sheet / Excel / CSV / Medusa, validation, **Map columns** with suggestions and Issues & fixes.
* Orders, stock, products (read-only for sheet sources), dashboard.
* Branding and Pages editor with live preview, Homepage builder, Ads.
* Settings: Orders (order modes), Integrations (Telegram, relay, webhooks, MCP keys), Auth, Users.
* AI assistant that knows the current page and proposes changes you apply with one click.

```sh
npm run dev -w @looq-store/admin     # :5174, proxy /api -> :5100
npm run build -w @looq-store/admin
```
Env: see `.env.example`. Deploy notes: `DEPLOY.md`.
