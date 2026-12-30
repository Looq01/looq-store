# Deploying the storefront

`@looq-store/storefront` builds to plain static files (`dist/`). Host them anywhere; the only runtime dependency is the store API.

## 1. Build

```bash
# from the repo root
VITE_STORE_API_URL=https://api.your-store.com npm run build -w @looq-store/storefront
```

* `VITE_STORE_API_URL` is baked in **at build time**. Leave it empty only when the site and the API share one origin (a reverse proxy routes `/api` to the server).
* `VITE_ADMIN_ORIGIN=https://admin.example.com` (optional, build time) is the admin origin allowed to drive the live preview (see §6). Without it the preview only works from localhost.
* Nothing secret belongs in this bundle. The admin key is never used by the storefront. Full threat model and deploy checklist: [../../docs/SECURITY.md](../../docs/SECURITY.md).

## 2. Allow the site on the API (CORS)

On the server set `CORS_ORIGINS` to the exact origin(s) of the deployed storefront, e.g.

```
CORS_ORIGINS=https://shop.example.com,https://your-project.pages.dev
```

The storefront sends `credentials: "include"` plus the headers `X-Cart-Id` and `X-Order-Token`, so the API must allow those headers and credentials for these origins. Live updates use Server-Sent Events from `GET /api/events` on the same base URL.

## 3. Pick a host

All presets ship in this folder (`public/_headers`, `vercel.json`, `netlify.toml`, same policy in each): SPA fallback, security headers (CSP, `frame-ancestors` limited to your admin, nosniff, referrer, permissions and opener policies, HSTS) and long-lived caching for `/assets/*`. **Replace the `https://admin.example.com` placeholder in `frame-ancestors` with your admin origin** (left as is, nothing can frame the store).

### Cloudflare Pages
* Build command: `npm run build -w @looq-store/storefront` (root directory = repo root)
* Output directory: `apps/storefront/dist`
* Environment variable: `VITE_STORE_API_URL`
* `public/_redirects` and `public/_headers` are picked up automatically.

### Vercel
* Root directory: `apps/storefront` (enable "include files outside root" so the workspace `shared` package is available), or build from the repo root and set the output to `apps/storefront/dist`.
* Build command: `npm run build`, output directory: `dist`.
* Environment variable: `VITE_STORE_API_URL`. `vercel.json` provides the rewrite and headers.

### Netlify
* Base directory: repo root. Build command: `npm run build -w @looq-store/storefront`. Publish directory: `apps/storefront/dist`
* Environment variable: `VITE_STORE_API_URL`. Copy/adjust `netlify.toml` to the repo root if you build from there (the `[build]` section is for a package-level build).

### S3 + CloudFront
* `aws s3 sync apps/storefront/dist s3://YOUR_BUCKET --delete`
* Upload `assets/*` with `Cache-Control: public, max-age=31536000, immutable`; `index.html` with `no-cache`.
* CloudFront: set a custom error response for 403/404 to `/index.html` with status 200 (SPA fallback) and attach a response-headers policy with the headers from `public/_headers`.

## 4. Checklist
* Open the deployed site, the browser console should show no CORS errors.
* Add to cart, reload, the cart should persist (cart id is kept in `localStorage`).
* If the catalogue source is read-only, the storefront shows a banner and disables ordering by itself.

## 5. Ads & CSP

The storefront can run first-party ads (direct creatives, sponsored products) and optional third-party ads (Google AdSense / Ad Manager, or any network via a snippet). Everything is configured in the admin (Ads) and delivered to the storefront by `GET /api/ads/config`; nothing ad-related is hardcoded in the bundle.

**Content-Security-Policy.** The shipped headers (`public/_headers`, `vercel.json`, `netlify.toml`) are strict by default and include one easily removable block for Google ads:

* `script-src`: `pagead2.googlesyndication.com`, `securepubads.g.doubleclick.net`, `googleads.g.doubleclick.net`, `www.googletagservices.com`, `tpc.googlesyndication.com`
* `frame-src`: `googleads.g.doubleclick.net`, `tpc.googlesyndication.com`, `securepubads.g.doubleclick.net`, `pagead2.googlesyndication.com`
* `img-src https: data: blob:` and `connect-src https:` already allow creatives and beacons from any HTTPS host.

If you do not use Google ads, delete those hosts from the header. If you use another network, add its origins the same way. The list you maintain in the admin (`cspAllowlist`, Ads > CSP allowlist) is the source of truth for what each provider needs: copy those origins into `script-src`, `frame-src` and, where a provider asks for it, `img-src` / `connect-src`, then redeploy. A static host cannot read the API at request time, so this step is manual. Inline scripts remain blocked (no `'unsafe-inline'` for scripts); snippets for third-party ads run inside a sandboxed `srcdoc` iframe that inherits this policy, so choose providers whose tag loads an external script.

**Consent.** When `consent.required` is on, the banner is shown until the visitor chooses (stored in `localStorage` as `looq.consent.v1`; footer "Cookie settings" reopens it). Until then only first-party ads (direct, sponsored) render; Google and third-party scripts are never loaded without consent. With `googleConsentMode` the page sets Consent Mode v2 defaults to `denied` and updates them on choice. Ads are never rendered on checkout, payment or order pages.

**ads.txt.** Ad networks fetch `https://your-store.com/ads.txt`, so it must be served from the site root. Options:

1. Static hosts: put the file at `public/ads.txt` (it is copied to the site root on build).
2. Or proxy it from the API (the content comes from the admin): uncomment/replace the placeholder rule, `https://YOUR-API-HOST/ads.txt` becomes your API origin.
   * Cloudflare Pages: `public/_redirects`, keep the line above the SPA fallback: `/ads.txt  https://YOUR-API-HOST/ads.txt  200`
   * Netlify: the commented `[[redirects]]` block in `netlify.toml`.
   * Vercel: the first entry in `rewrites` in `vercel.json` ships with the `YOUR-API-HOST` placeholder; edit it (or remove it when using a static `public/ads.txt`).

**Ad blockers.** A blocked or empty slot collapses without leaving a gap and logs nothing beyond the blocked network request; the rest of the site is unaffected.

**Image helper.** Product images from known CDNs (Unsplash, Cloudinary, imgix, Shopify, picsum) are resized by rewriting the URL. Other HTTPS images go through `GET {API}/img?url=&w=&q=`; if you serve the storefront and API from the same origin, route `/img` and `/ads.txt` to the API as well (the Vite dev proxy already does).

## 6. Admin live preview

When the storefront is opened in an iframe with `?lsPreview=1`, it checks who embeds it (`location.ancestorOrigins`, else the referrer origin). Only an origin listed in `VITE_ADMIN_ORIGIN` (or localhost, for dev) may use the bridge: it then accepts `postMessage({ type: "looq-preview-config", config, ads })` from that parent window and origin only, and posts `{ type: "looq-preview-ready" }` to that origin once. Everyone else gets a normal storefront. Two settings make the preview work in production, and both name the same admin origin:

1. the header `frame-ancestors https://admin.example.com` (already in the shipped headers; replace the placeholder; there is no `X-Frame-Options` on the storefront), and
2. the build variable `VITE_ADMIN_ORIGIN=https://admin.example.com`.

## 7. Commerce backend (`looq` or `medusa`)

At boot the storefront calls `GET /api/tenant/public` (fail-soft: if it is unreachable it behaves as `looq`). The answer decides where catalogue, cart, checkout and accounts live:

| `backend` | Talks to | Notes |
|---|---|---|
| `looq` | our platform server (`VITE_STORE_API_URL`) | facets, price/brand filters, live updates, cookie + CSRF accounts |
| `medusa` | `tenant.medusa.baseUrl` directly, Medusa v2 Store API, header `x-publishable-api-key` | no facets (the filter UI hides itself, sort = relevance / newest), brand links off, accounts = Medusa `emailpass` (+ Google when enabled) |

The platform server is still used for storefront config, ads and the assistant in both modes. The same Medusa adapter also works against OUR server's read-only `/store/*` mirror.

**`VITE_COMMERCE_BACKEND=looq|medusa`** is an optional *build-time override* that wins over the tenant config. With `medusa` and no Medusa block in the tenant it falls back to `VITE_MEDUSA_URL` / `VITE_MEDUSA_PUBLISHABLE_KEY`, and finally to the API origin (our `/store` mirror). The publishable key is public by design; never put a secret key in any `VITE_*` variable.

Medusa notes: the browser needs CORS (`STORE_CORS`) for your storefront origin. Guest orders cannot be re-read from Medusa (the Store API needs a customer token), so the confirmation is kept on the device and "Track order" only finds orders placed on this device; logged-in customers see all their orders. Checkout supports Medusa's manual provider (`pp_system_default`); hosted gateways need their own payment UI. The access token lives in memory + `sessionStorage` only.

## 8. Accounts & checkout

* Cookie mode (default): `ls_session` is httpOnly; the storefront keeps only the CSRF token in memory and sends `X-CSRF-Token` on state-changing calls. The API must allow credentials and the headers `X-CSRF-Token`, `X-Cart-Id`, `X-Order-Token`, `X-Auth-Mode`, `Authorization`.
* Static hosting on another site: build with `VITE_AUTH_MODE=bearer`; the token is kept in `sessionStorage`, never `localStorage`.
* Browsing, bag and wishlist never need an account. By default **checkout asks the shopper to log in** (and returns to the same step afterwards, address and step are kept in `sessionStorage`, never card data). Set `VITE_CHECKOUT_LOGIN=optional` to allow guest checkout.
* The server must recompute prices and totals itself and honour `Idempotency-Key` (the storefront sends one per order attempt). Card numbers must never reach our code in production: use hosted gateway fields; the `mock` card form exists for test mode only.
* `/api/tenant/public` `features.ai === false` hides the shopping assistant; a 404 from the assistant endpoint hides it too.

## 9. Search engines (Cloudflare Workers only)

`wrangler.jsonc` puts `worker/index.js` in front of the static files, so each shop's pages can be read without JavaScript:

* home, `/shop`, `/c/*`, `/categories`, `/product/*` and `/p/*` get their own title, description, canonical, Open Graph / Twitter tags, JSON-LD and visible HTML inside `#root` (React replaces it when it loads);
* every shop gets its own `/robots.txt` and `/sitemap.xml` (up to 2,400 products);
* unknown shops, products, categories and paths answer `404`;
* cart, checkout, account, sign-in and search pages, sample shops and `demo.` send `X-Robots-Tag: noindex`.

It reads the shop over the `API` service binding, so **deploy `looq-store-api` first**. If the API is slow or down, visitors get the plain app shell as before. Pages are cached at the edge for 60 s, sitemaps for 1 h.

**A new route in `src/App.jsx` must also be added to `worker/routes.js`, or it answers 404.**
