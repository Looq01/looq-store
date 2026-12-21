# Deploying the admin (static)

The admin is a static single-page app. Any static host works (Cloudflare Pages, Netlify, Vercel, S3 + CDN, nginx).

## 1. Build

```bash
# from the repo root
VITE_STORE_API_URL=https://api.example.com npm run build:admin   # output: packages/admin-web/dist
```

* `VITE_STORE_API_URL` is read **at build time**. Leave it empty only if the admin and the API share one origin (e.g. a reverse proxy sends `/api/*` to the server).
* **Never put the admin key in an env var or in the build.** It is typed into the sign-in screen and kept in `sessionStorage` (forgotten when the tab closes).

## 2. Host

| Host | Setup |
|---|---|
| Cloudflare Pages | Build command `npm run build:admin`, output `packages/admin-web/dist`. `public/_headers` and `public/_redirects` are picked up automatically. |
| Netlify | `netlify.toml` already sets the build, SPA redirect and security headers. |
| Vercel | `vercel.json` already sets the rewrite and security headers. Set the root to `packages/admin-web` or run the build from the repo root. |

Shipped security headers: strict CSP (`default-src 'self'`, no inline scripts, `frame-ancestors 'none'`), `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `X-Robots-Tag: noindex`, HSTS. The live preview embeds your storefront in an iframe, so `frame-src` allows `https:` and `http://localhost:*` (tighten it to your storefront origin in production). If your API runs on plain `http://` (local testing), add that origin to `connect-src`.

## 3. Let the API accept the admin origin

On the **server**, add the admin origin to the CORS allow-list (`CORS_ORGINS`; use the exact variable name in the server's `.env.example`), e.g.

```
CORS_ORGINS=https://shop.example.com,https://admin.example.com
```

Requests send `X-Admin-Key` without cookies (`credentials: "omit"`), so no wildcard-with-credentials is needed — and a wildcard should not be used.

## 4. Protect it

The admin key is the only login. Put one more layer in front:

* **Cloudflare Access** (Zero Trust → Access → Applications) in front of the admin hostname — SSO or one-time email codes — **recommended**; or
* an IP allow-list at your CDN / firewall; or
* a separate, hard-to-guess hostname that is not linked from the storefront.

Use a long random `ADMIN_KEY` (32+ chars). The API rate-limits wrong keys (the admin shows "too many attempts" on HTTP 429).

## Local development

```bash
npm run dev:server   # API on :5099
npm run dev:admin    # admin on http://localhost:5174, /api is proxied to :5099
```
