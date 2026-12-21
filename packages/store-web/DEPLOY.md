# Deploying the storefront

`@looq-store/store-web` builds to plain static files (`dist/`). Host them anywhere; the only runtime dependency is the store API.

## 1. Build

```bash
# from the repo root
VITE_STORE_API_URL=https://api.your-store.com npm run build -w @looq-store/store-web
```

* `VITE_STORE_API_URL` is baked in **at build time**. Leave it empty only when the site and the API share one origin (a reverse proxy routes `/api` to the server).
* Nothing secret belongs in this bundle. The admin key is never used by the storefront.

## 2. Allow the site on the API (CORS)

On the server set `CORS_ORIGINS` to the exact origin(s) of the deployed storefront, e.g.

```
CORS_ORIGINS=https://shop.example.com,https://your-project.pages.dev
```

The storefront sends `credentials: "include"` plus the headers `X-Cart-Id` and `X-Order-Token`, so the API must allow those headers and credentials for these origins. Live updates use Server-Sent Events from `GET /api/events` on the same base URL.

## 3. Pick a host

All presets ship in this folder: SPA fallback, security headers (CSP, `frame-ancestors 'none'`, nosniff, referrer and permissions policies) and long-lived caching for `/assets/*`.

### Cloudflare Pages
* Build command: `npm run build -w @looq-store/store-web` (root directory = repo root)
* Output directory: `packages/store-web/dist`
* Environment variable: `VITE_STORE_API_URL`
* `public/_redirects` and `public/_headers` are picked up automatically.

### Vercel
* Root directory: `packages/store-web` (enable "include files outside root" so the workspace `core` package is available), or build from the repo root and set the output to `packages/store-web/dist`.
* Build command: `npm run build`, output directory: `dist`.
* Environment variable: `VITE_STORE_API_URL`. `vercel.json` provides the rewrite and headers.

### Netlify
* Base directory: repo root. Build command: `npm run build -w @looq-store/store-web`. Publish directory: `packages/store-web/dist`
* Environment variable: `VITE_STORE_API_URL`. Copy/adjust `netlify.toml` to the repo root if you build from there (the `[build]` section is for a package-level build).

### S3 + CloudFront
* `aws s3 sync packages/store-web/dist s3://YOUR_BUCKET --delete`
* Upload `assets/*` with `Cache-Control: public, max-age=31536000, immutable`; `index.html` with `no-cache`.
* CloudFront: set a custom error response for 403/404 to `/index.html` with status 200 (SPA fallback) and attach a response-headers policy with the headers from `public/_headers`.

## 4. Checklist
* Open the deployed site, the browser console should show no CORS errors.
* Add to cart, reload, the cart should persist (cart id is kept in `localStorage`).
* If the catalogue source is read-only, the storefront shows a banner and disables ordering by itself.
