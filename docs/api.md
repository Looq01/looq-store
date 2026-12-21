# looq-store HTTP API (contract)

Base URL = `VITE_STORE_API_URL` on the web apps (empty string = same origin / Vite dev proxy to `http://localhost:5099`).
All bodies are JSON unless stated. All types live in `@looq-store/core` (`packages/core/src/types.ts`).
Errors: `{ "error": { "code": "string", "message": "human readable", "details"?: any } }` with a proper HTTP status.

## Identity of requests

* **Cart**: the server sets an httpOnly cookie `ls_cart` **and** returns the cart id in every cart response (`cart.id`).
  Browsers on a different origin (static hosting) must store the id in `localStorage` and send it as header `X-Cart-Id`.
  Header wins over cookie. If neither is present a new cart is created on first write.
  Always call `fetch(url, { credentials: "include" })` **and** send `X-Cart-Id` when known.
* **Admin**: header `X-Admin-Key: <ADMIN_KEY>` on every `/api/admin/*` call (401 when missing/wrong, 429 when rate-limited).
  The admin key lives only in `sessionStorage` of the admin app, never in a bundle or env.
* **Order access**: `X-Order-Token: <token>` header (or `?token=`). The token is returned by checkout/lookup.

## Public endpoints

| Method + path | Returns |
|---|---|
| `GET /api/health` | `{ ok: true }` |
| `GET /api/source` | `SourceInfo` (source kind, `label` badge text, capabilities, `checkoutEnabled`, `checkoutDisabledReason`, `catalogLive`, `paymentMethods`, `currency`, `shippingFlat`, `freeShippingOver`) |
| `GET /api/storefront` | `StorefrontConfig` (branding, hero, footer, contact, social, `onboarded`) |
| `GET /api/products?q=&category=&brand=&ids=a,b,c&gender=&minPrice=&maxPrice=&sort=newest\|price-asc\|price-desc\|featured&page=1&limit=24` | `ProductPage` (`items`, `total`, `page`, `limit`, `categories:[{name,count}]` for the whole filtered-by-q set) |
| `GET /api/products/:idOrHandle` | `Product` (404 if missing / not active) |
| `GET /api/search/suggest?q=` | `{ items: Pick<Product,"id"\|"handle"\|"title"\|"images"\|"price"\|"currency">[] }` (max 6) |
| `GET /api/cart` | `PricedCart` (empty cart if none) |
| `POST /api/cart/items` `{ productId, variantId, qty }` | `PricedCart` (adds / increments; 409 `out_of_stock` when qty exceeds stock) |
| `PATCH /api/cart/items` `{ variantId, qty }` | `PricedCart` (qty 0 removes) |
| `DELETE /api/cart/items/:variantId` | `PricedCart` |
| `DELETE /api/cart` | empty `PricedCart` |
| `POST /api/checkout` `{ address: Address, delivery: "standard"\|"express", paymentMethod: "cod"\|"mock"\|"razorpay", card?: { number, name, expiry, cvc } }` + optional header `Idempotency-Key` | `{ order: PublicOrder, token: string }`. 409 `checkout_disabled` (source read-only, message explains), 422 validation errors `details: AddressErrors`, 402 `payment_failed` |
| `GET /api/orders/:id` (+ `X-Order-Token`) | `PublicOrder` (no phone/email/street address) |
| `POST /api/orders/lookup` `{ orderNumber, contact }` (`contact` = the email or phone used) | `{ order: PublicOrder, token }` (generic 404 on mismatch) |
| `POST /api/newsletter` `{ email }` | `{ ok: true }` |
| `GET /api/events` | Server-Sent Events; `data:` lines are JSON `StoreEvent`; comment heartbeat every 25 s |

`mock` card payment: any 16-digit number succeeds except `4000000000000002` (declined). `delivery`: standard = base shipping, express = base + 99.

Shipping: `shippingFlat` unless subtotal >= `freeShippingOver`.

## Admin endpoints (`X-Admin-Key`)

| Method + path | Notes |
|---|---|
| `GET /api/admin/ping` | `{ ok: true, source: SourceInfo }` – use as the "key prompt" validator |
| `GET /api/admin/stats` | `{ orders, revenue, pendingOrders, products, lowStock: number, currency }` |
| `GET /api/admin/source` | `{ info: SourceInfo, connection: Record<string,string> /* non-secret details: sheet id, file path, base url… */, report: ValidationReport \| null, template: { csv: string, xlsx: string } /* download urls */ }` |
| `POST /api/admin/source/validate` | re-reads the source, returns fresh `ValidationReport` |
| `GET /api/admin/source/template?format=csv\|xlsx` | file download of the standard template (header + 2 example products) |
| `GET /api/admin/products?q=&page=&limit=&status=` | `ProductPage` including draft/archived |
| `POST /api/admin/products` `Product-ish` | 409 `read_only_source` unless `capabilities.catalogEdit` |
| `PUT /api/admin/products/:id`, `DELETE /api/admin/products/:id` | same rule |
| `PATCH /api/admin/products/:id/stock` `{ variantId, stock?: number, delta?: number }` | works on every writable source (sheets log a delta in `looq_stock_log`) |
| `GET /api/admin/orders?status=&page=&limit=` | `{ items: Order[], total, page, limit }` (full PII – admin only) |
| `GET /api/admin/orders/:id` | `Order` |
| `PATCH /api/admin/orders/:id/status` `{ status: OrderStatus }` | `Order` |
| `POST /api/admin/import?filename=products.csv\|products.xlsx&dryRun=1` raw body (`Content-Type: application/octet-stream`) | `{ report: ValidationReport, imported: number, dryRun: boolean }`. With `dryRun=1` only validates. Real import only when `catalogEdit`; otherwise 409 `read_only_source` (message tells the owner to edit the sheet/file) |
| `GET /api/admin/storefront` / `PUT /api/admin/storefront` | `StorefrontConfig` (PUT merges partial; validates hex accent, URL-ish fields) |
| `POST /api/admin/storefront/import?filename=storefront.csv\|.json` raw body | `{ config: StorefrontConfig }` (CSV is `key,value` rows, see `samples/storefront.csv`) |
| `GET /api/admin/subscribers` | newsletter emails (admin only) |

## Webhook

`POST /webhooks/gsheet` with header `X-Webhook-Secret: <GSHEET_WEBHOOK_SECRET>` (constant-time compared) → `202 { ok: true }`, triggers an immediate re-read + diff.

## Order lifecycle

`pending` (COD placed) → `processing` → `shipped` → `delivered`; card (mock) orders start `paid`. `cancelled`/`refunded` terminal.
`PublicOrder.paymentStatus` is `unpaid` for COD until delivered.
