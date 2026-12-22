# Frontend security (storefront + admin)

## Reporting a vulnerability

Please don't open a public issue. Use GitHub's private report instead: open the **Security** tab of
[looq-store](https://github.com/Mayank06711/looq-store/security), then **Report a vulnerability**. You'll get a reply within a few days,
and we'll credit you in the fix unless you'd rather stay anonymous.

Scope: `apps/storefront`, `apps/admin`, `packages/shared`. Both apps are static SPAs: there is no server code here, so the
browser, the hosting headers and the API are the whole attack surface. The API's own controls (auth, CORS, rate limits,
price recomputation, role checks) live in `looq-store-server` and are out of scope; this page lists what the frontends
**assume** from it.

## Threat model

| Who | Wants | Where they get in |
|---|---|---|
| Malicious shopper / link sender | XSS, fake order summaries, open redirect after login | Order link `/o#hash`, `?next=`, search/filter params, assistant text |
| Compromised or careless store owner / ad provider | Run script on the storefront, spoof pages | Config text (pages, hero, footer links), ad snippet and script URL |
| Third-party page | Clickjack the storefront or admin, inject config into the live preview | `<iframe>`, `postMessage` |
| Network attacker | Steal admin token, tamper bundle | Missing HTTPS/HSTS, loose CSP |
| Curious staff user | See owner-only data | Reaching admin-only API routes through the UI |

Out of scope here: a compromised API (it is trusted for config and catalogue), a compromised static host, XSS in a browser extension.

## Controls

**No HTML path.** There is no `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function` or `document.write` in either app.
Owner pages (Markdown), the admin Markdown preview, order summaries and assistant answers are rendered as React elements only.
Links from data go through an allow-list (control characters are rejected too: browsers strip a tab/CR/LF, so `/<tab>/host` would otherwise turn into `//host`): `safeHref` (in-store path, http(s), mailto, tel), `safeWebHref` for assistant text
(in-store path or http(s) only), `safeHttpUrl` in the admin. `//host` and `/\host` are rejected. External links use
`rel="noopener noreferrer"`; ads add `sponsored`.

**Outgoing chat / payment URLs** (`wa.me`, `t.me`, `upi://`) are built from validated parts and `encodeURIComponent`
(`waUrl`, `tgUserUrl`, `tgShareUrl`, `upiUrl`). `openOrNavigate` refuses anything that is not `http(s):` or `upi:`.

**Order summary `/o#<base64url JSON>`** is untrusted input. `decodeOrder` caps the size (12 000 chars), accepts only the
base64url alphabet, type-checks every field (`typeof` number/string, ranges, trimmed, capped), strips control and bidi
characters, builds a fresh object field by field (no spreading into config, no prototype pollution) and renders as text.
It never becomes a URL, key or markup. The page says it is not a receipt: the link is not signed, so anyone can make one.

**Open redirects.** `?next=` is passed through `safeNext` (same-origin absolute path only, no `//`, `/\`, CR/LF) on login,
signup and the Medusa OAuth return. The Google start URL receives only that sanitised path. The admin has no `next` param
(it keeps the current URL); its Google return path is the constant `/?signin=google`.

**Live preview bridge** (`?lsPreview=1`, admin to storefront iframe):

- Admin side (`LivePreview.jsx`): messages are accepted only if `e.origin` equals the configured storefront origin **and**
  `e.source` is the preview iframe; outgoing messages use that origin as `targetOrigin`. The iframe is `sandbox`ed
  (scripts, same-origin storage, forms, popups, **no top navigation**).
- Storefront side (`StoreProvider.jsx`): the bridge is switched on only if the page is framed, `lsPreview=1`, **and** the
  embedding origin (`location.ancestorOrigins`, else `document.referrer`) is in `VITE_ADMIN_ORIGIN` (or localhost, for dev).
  Messages are accepted only from `window.parent` with `e.origin` equal to that origin; the "ready" message is sent to that
  origin, never `"*"`. Payloads are only data: merged with a prototype-key filter, then re-sanitised by the same
  `mergeConfig`/`mergeOrderModes` code as server config. Nothing is evaluated. The preview can never turn off the
  "Powered by" badge. Any other page that frames the storefront with `?lsPreview=1` gets an ordinary storefront.

**Ads.**

- Third-party snippets run in `<iframe sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" srcdoc>`: opaque origin
  (no `allow-same-origin`), no access to cookies, storage, the cart or the parent DOM.
- The provider script URL is no longer loaded into the storefront page. It is added **inside** that sandboxed frame, only
  if it is `https:` and its host is in the owner's allowlist (`cspAllowlist`, Ads > CSP allowlist). The CSP is the second gate.
- Nothing third-party (Google scripts, snippets, provider script) loads before consent when `consent.required` is on
  (the default, and what a missing server value falls back to). Ads never render on checkout / order pages.
- Google ids are format-checked (`pub-…`, slot ids) before they reach a script URL or attribute. Direct creatives render as
  `<img>`/`<video>`; click URLs are checked with `safeHref`.
- The admin assistant can never set `thirdpartySnippet`, scripts or URLs it did not validate (`reducers.js`).

**Assistant.** Answers are plain text (`RichText`: bold, bullets, safe links). Product cards are fetched from the catalogue
by id (the model never supplies card HTML or image URLs). Actions are validated buttons (`apply_filters` is rebuilt by
`filtersUrl` from typed fields; product ids are `encodeURIComponent`ed). Only chat text + a small page context (page kind,
filters, product ids) is sent, with `credentials: "omit"`.

**Tokens and secrets.**

| What | Where it lives | Notes |
|---|---|---|
| Admin access token (bearer mode) | module state + **`sessionStorage`** (`looq.accessToken`) | Gone when the tab closes; never in a URL, log or `localStorage`; cleared on sign-out and on any 401 |
| Admin cookie mode (after "Continue with Google") | httpOnly cookie set by the API; CSRF token **in memory** | `X-CSRF-Token` on writes |
| Shopper session | httpOnly cookie + CSRF in memory (default), or bearer in `sessionStorage` (`VITE_AUTH_MODE=bearer`), Medusa JWT in `sessionStorage` | Logout clears all of it |
| Cart id, order tokens, wishlist, consent | `localStorage` | Order tokens are per-order read capabilities (kept for guest "track order", capped at 25); all reads are parsed defensively and type-checked |
| Checkout draft, assistant chat, scroll | `sessionStorage` | Never card data |
| One-time setup key (`ADMIN_KEY`), payment / OAuth secrets | React state only until Save, then cleared | Write-only: the API never returns them, so they are never pre-filled; the UI shows "configured" |

Only `VITE_*` values are in the bundle, and only publishable ones: `VITE_STORE_API_URL`, `VITE_AUTH_MODE`,
`VITE_COMMERCE_BACKEND`, `VITE_MEDUSA_URL`, `VITE_MEDUSA_PUBLISHABLE_KEY` (public by design), `VITE_ADMIN_ORIGIN`, `VITE_CURRENCY`,
`VITE_ASSISTANT_PATH`. **Never** put a secret in a `VITE_*` variable. The admin shows a warning if a `sk_`/`rk_` key is pasted where a publishable key belongs.
Reset-password tokens are read once and removed from the address bar (`history.replaceState`).

**Roles are UX only.** The admin hides `/settings/*` from staff (`AdminOnly`), but every guard that matters is on the API.
The UI assumes the API returns 403 for staff on: users, auth settings, tenant, integrations, payments provider, the admin
assistant, and PII-heavy order data (docs/api.md marks orders "admin only"). The UI renders whatever the API returns; it
does not rely on hiding fields client-side.

## Headers and CSP

Source of truth: `apps/*/public/_headers` (Cloudflare Pages / Netlify), mirrored in `vercel.json` and `netlify.toml`.
The three files of each app carry the same policy.

| Header | Storefront | Admin |
|---|---|---|
| `script-src` | `'self'` + Razorpay + the 5 Google ad hosts (delete what you do not use). **No `unsafe-inline`, no `unsafe-eval`** | `'self'` only |
| `style-src` | `'self' 'unsafe-inline'` + Google Fonts | same (React `style=` attributes need it; it cannot run script) |
| `connect-src` | `'self' https:` (see trade-off below) | `'self'` + API origin + storefront origin (preview probe) |
| `frame-src` | Razorpay + Google ad hosts | storefront origin only |
| `frame-ancestors` | **admin origin only** (preview) | `'none'` (+ `X-Frame-Options: DENY`) |
| `object-src`, `base-uri`, `form-action` | `'none'`, `'self'`, `'self'` | same |
| `Referrer-Policy` | `strict-origin-when-cross-origin` (ad networks need the origin) | `no-referrer` |
| `Permissions-Policy` | camera, mic, geolocation, usb off; `payment=(self)` | all off |
| `Cross-Origin-Opener-Policy` | `same-origin-allow-popups` (payment popups keep working) | `same-origin` |
| `Strict-Transport-Security` | `max-age=31536000` | `max-age=63072000; includeSubDomains` |
| Cache | `/assets/*` immutable 1 year (hashed); `index.html` `no-cache` | same, `index.html` `no-store` |

**Storefront may be framed only by the admin.** `frame-ancestors https://admin.example.com` ships as a placeholder; replace it
with the real admin origin. Left unchanged, nothing can frame the site (the safe default) and the admin preview shows
"isn't answering". There is intentionally no `X-Frame-Options` on the storefront: it cannot name a single origin
(`ALLOW-FROM` is dead) and modern browsers ignore it when `frame-ancestors` exists. Also build the storefront with
`VITE_ADMIN_ORIGIN=https://admin.example.com` so the page itself agrees (defence in depth: the header stops framing, the
build flag stops message injection if the header is ever loosened).

**Why `connect-src https:` on the storefront.** Ad networks, Razorpay and a Medusa backend call many hosts and change them
without notice; a tight list breaks revenue and payments silently. This is safe only because scripts are locked to
`'self'` + the listed hosts (there is no injection point left to exfiltrate from). If you run no ads and no Razorpay, tighten it:
`connect-src 'self' https://api.example.com` (add your Medusa origin if used).

**HSTS.** Set on the host as well if it offers a toggle. `includeSubDomains` on the admin assumes a dedicated hostname; do not
add `preload` unless every subdomain of the parent domain is https-only forever.

## Deploy checklist

1. Build the storefront with `VITE_STORE_API_URL`, `VITE_ADMIN_ORIGIN`; the admin with `VITE_STORE_API_URL`. Nothing else secret.
2. Replace placeholders in `_headers` / `vercel.json` / `netlify.toml` of **both** apps:
   `https://api.example.com` (API), `https://shop.example.com` (storefront), `https://admin.example.com` (admin).
   One-liner: `sed -i 's#https://api.example.com#https://api.mystore.com#g' apps/*/public/_headers apps/*/vercel.json apps/*/netlify.toml` (repeat per placeholder).
3. Check the live response headers (`curl -sI https://shop… | grep -i -E 'content-security|frame|strict'`) and the browser console for CSP violations.
4. API: CORS allow-list = exact storefront and admin origins (no `*`, credentials allowed); `ADMIN_KEY` 32+ random chars, rotated after setup.
5. Put the admin behind Cloudflare Access / an IP allow-list / a non-public hostname as well.
6. Run `npm audit --omit=dev` and review (see below).
7. Production payment methods must not include the `mock` card form (test mode only); card numbers must never reach our code.

## Known residual risks

- **react-router-dom 6.26.2** is pinned and affected by two `@remix-run/router` advisories (open redirect / XSS via redirects,
  fixed in router 1.23.3 = react-router-dom 6.30.x). Not reachable today: every `navigate`/`<Navigate>`/`<Link to>` target comes from
  `safeNext`, `safeHref` (rejects `//`, `/\`) or code constants. Upgrade the exact pin (apps and the `shared` peer dependency) to 6.30.x when convenient.
- `zod` 3.24.1 (`packages/shared`, high advisory: memory exhaustion on huge arrays) is imported only through `@looq-store/shared/schemas` by the server; it is not in either browser bundle.
- The `mock` card form posts the entered card to the API when the server advertises the `mock` payment method. Make sure production servers never do.
- The order summary link is unauthenticated by design (it works with no server); it says so on the page.
- Third-party ad snippets are owner-supplied code. The sandbox protects the store, not the visitor from the ad network's own behaviour; `allow-popups-to-escape-sandbox` lets ads open unsandboxed tabs (needed by most networks).
- `style-src 'unsafe-inline'` remains (style injection only).
- Order tokens and the cart id live in `localStorage`, readable by any script on the origin; the strict script CSP is what protects them.
