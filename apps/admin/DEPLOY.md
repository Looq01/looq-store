# Deploying the admin (static)

The admin is a static single-page app. Any static host works (Cloudflare Pages, Netlify, Vercel, S3 + CDN, nginx).

## 1. Build

```bash
# from the repo root
VITE_STORE_API_URL=https://api.example.com npm run build:admin   # output: apps/admin/dist
```

* `VITE_STORE_API_URL` is read **at build time**. Leave it empty only if the admin and the API share one origin (e.g. a reverse proxy sends `/api/*` to the server).
* **Never put a password, token or setup key in an env var or in the build.** Sign-in is email + password; the access token is kept in `sessionStorage` only (forgotten when the tab closes).

## 2. Host

| Host | Setup |
|---|---|
| Cloudflare Pages | Build command `npm run build:admin`, output `apps/admin/dist`. `public/_headers` and `public/_redirects` are picked up automatically. |
| Netlify | `netlify.toml` already sets the build, SPA redirect and security headers. |
| Vercel | `vercel.json` already sets the rewrite and security headers. Set the root to `apps/admin` or run the build from the repo root. |

Shipped security headers: strict CSP (`default-src 'self'`, no inline scripts, `frame-ancestors 'none'`), `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `X-Robots-Tag: noindex`, COOP, HSTS. `connect-src` and `frame-src` name the API and storefront origins with placeholders: **replace `https://api.example.com` (API) and `https://shop.example.com` (storefront) in `public/_headers`, `vercel.json` and `netlify.toml`** before deploying (same-origin API needs no entry). The live preview embeds the storefront, so it must also allow this admin to frame it and be built with `VITE_ADMIN_ORIGIN` (storefront DEPLOY.md §6). The Google Sheet picker ("Connect Google Sheet") also needs `https://apis.google.com` in `script-src`, `docs.google.com / drive.google.com / accounts.google.com / content.googleapis.com` in `frame-src` and `www.googleapis.com / content.googleapis.com` in `connect-src` (already in the shipped headers). If your API runs on plain `http://` (local testing), add that origin to `connect-src`. Threat model and checklist: [../../docs/SECURITY.md](../../docs/SECURITY.md).

## 3. Let the API accept the admin origin

On the **server**, add the admin origin to the CORS allow-list (use the exact variable name in the server's `.env.example`), e.g.

```
CORS_ORGINS=https://shop.example.com,https://admin.example.com
```

The admin signs in with `X-Auth-Mode: bearer` and sends `Authorization: Bearer <token>` on every call, so the API's CORS must allow the request headers `Authorization`, `X-Auth-Mode`, `X-Admin-Key` (first-run setup only), `X-CSRF-Token` and `Content-Type`. Never use a wildcard origin.

"Continue with Google" (optional, enabled in Settings > Sign-in) uses a cookie session instead: the API redirects back to `<admin origin>/?signin=google`, and the admin then calls `GET /api/auth/me` with credentials. That path needs `Access-Control-Allow-Credentials: true` for the exact admin origin, and cross-site cookies (`SameSite=None; Secure`) if the admin and API are on different sites. The Google redirect URI to register is shown in Settings > Sign-in (`<API base>/api/auth/google/callback`).

## 4. First run and protecting it

1. Open the admin. A fresh store shows **Set up this store**: paste the one-time setup key (the server's `ADMIN_KEY`), then enter your name, email and password. The key is sent once as `X-Admin-Key` to `POST /api/admin/bootstrap-admin` and is never stored; you are signed in straight after.
2. Add more admins or staff in **Settings > Users**.

Put one more layer in front:

* **Cloudflare Access** (Zero Trust > Access > Applications) in front of the admin hostname — SSO or one-time email codes — **recommended**; or
* an IP allow-list at your CDN / firewall; or
* a separate, hard-to-guess hostname that is not linked from the storefront.

Use a long random `ADMIN_KEY` (32+ chars) and rotate it after setup. The API rate-limits sign-in; the admin shows a countdown on HTTP 429.

## Local development

```bash
npm run dev:server   # API on :5100
npm run dev:admin    # admin on http://localhost:5174, /api is proxied to :5100
```
