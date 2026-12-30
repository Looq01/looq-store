# Deploy the Looq Store web apps on Cloudflare

This repo has three web apps. Each one is a plain static site that Cloudflare serves from its own network, so there is no server to look after, and **static files cost nothing** (free and unlimited, see [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)).

| App | Folder | Cloudflare Worker name | Address (example domain looqstore.com) |
|---|---|---|---|
| Marketing site | `apps/site` | `looq-site` | `looqstore.com`, `www.looqstore.com` |
| Customer storefront | `apps/storefront` | `looq-storefront` | every shop: `acme.looqstore.com` |
| Shop admin | `apps/admin` | `looq-admin` | every shop: `acme-admin.looqstore.com` |

The apps do not talk to a separate API address. Each shop's storefront and admin call `/api/...` **on their own address**, and a Cloudflare route sends those calls to the API Worker from the `looq-store-server` repo. That is how the API knows which shop a request belongs to. The full picture, DNS, costs, secrets, email and AI are in **`looq-store-server/docs/deploy-cloudflare.md`**: follow that guide in order, it tells you when to come here (its Step 7).

## What is already prepared in this repo

| File | What it does |
|---|---|
| `apps/*/wrangler.jsonc` | Worker name, the addresses it answers on, the `dist` folder to upload, and `"not_found_handling": "single-page-application"` (every unknown page opens `index.html`, so links like `/orders` work after a refresh). |
| `apps/*/.env.cloudflare` | The public build settings used for the Cloudflare build (no secrets). |
| `scripts/cloudflare-prepare.mjs` | Runs between build and deploy: removes the Pages-style `_redirects` file, points the security headers (`_headers`) at your domain, and skips files bigger than Cloudflare's 25 MiB limit. |
| `package.json` scripts | `deploy:cf:storefront`, `deploy:cf:admin`, `deploy:cf:site`, and `deploy:cf` for all three. |

## Settings that matter (all read at build time)

Nothing secret ever goes in these: they are baked into public files.

| Variable | App | Value for Cloudflare | Meaning |
|---|---|---|---|
| `VITE_STORE_API_URL` | storefront, admin | **empty** | Empty means "same address as this page". Keep it empty so `acme.looqstore.com/api/*` reaches the API. |
| `VITE_AUTH_MODE` | storefront | `cookie` | Shoppers stay signed in with a secure cookie (works because the API shares the address). |
| `VITE_ADMIN_ORIGIN` | storefront | empty | Exact admin address allowed to drive the admin's live preview, for example `https://acme-admin.looqstore.com`. Cannot hold a wildcard, see Known gaps. |
| `VITE_CHECKOUT_LOGIN` | storefront | not set | Set to `optional` to let guests check out without an account. |
| `VITE_COMMERCE_BACKEND`, `VITE_MEDUSA_URL`, `VITE_MEDUSA_PUBLISHABLE_KEY` | storefront | not set | Only for shops that sell through a Medusa backend. |
| `VITE_ADMIN_URL` | site | `https://looqstore.com` | Where "Start free" sends visitors (plus `/signup`). See Known gaps. |
| `LOOQ_DOMAIN` | deploy script only | default `looqstore.com` | Your domain for the security headers. Set it if you use another one (`set LOOQ_DOMAIN=mydomain.com` on Windows, `LOOQ_DOMAIN=mydomain.com npm run ...` on Mac/Linux). |

To use another domain also replace `looqstore.com` in the three `apps/*/wrangler.jsonc` files.

## Deploy

You need the DNS wildcard record and the API Worker first (server guide, Steps 1 to 6). Then, from this repo's root folder:

```bash
npm install
npx wrangler login        # once, opens a browser, click Allow
npm run deploy:cf:storefront
npm run deploy:cf:admin
npm run deploy:cf:site
```

Each command builds the app, prepares the files, and uploads them. The first run asks to install `wrangler`; answer yes. A deploy takes about a minute.

Order matters only slightly: deploy the **admin** and **storefront** before opening a shop for the first time, and deploy the **site** last (it takes over `looqstore.com` and `www.looqstore.com`, and Cloudflare creates those DNS records for you; if it complains that a record already exists, delete the old `looqstore.com` or `www` record in DNS and run it again).

## Check it

```bash
curl -I https://acme.looqstore.com/            # 200, HTML (the storefront)
curl -I https://acme-admin.looqstore.com/      # 200, HTML (the admin)
curl -I https://looqstore.com/                 # 200, HTML (the site)
curl -i https://acme.looqstore.com/api/tenant/public   # JSON from the API (needs shop "acme" to exist)
```

In the browser: open `https://acme.looqstore.com`, add something to the bag, reload (the bag stays), open `https://acme-admin.looqstore.com` and sign in. Press F12 → Console: there should be no red CORS errors.

## What to expect in the dashboard

Cloudflare → **Workers & Pages** lists `looq-site`, `looq-storefront`, `looq-admin` (and `looq-store-api`). Under each, **Settings → Domains & Routes** shows its addresses. **Deployments** lets you roll back to an earlier version with one click.

## Updating later

Change the code, run the same `npm run deploy:cf:<app>` again. Browsers get the new version on the next visit; the app's file names change on every build so nobody sees stale files.

**IndexNow (marketing site only).** `deploy:cf:site` also tells Bing and the other [IndexNow](https://www.indexnow.org/) engines which pages changed (Google does not use IndexNow). `scripts/indexnow.mjs plan` compares the new build with the live pages before the upload, and `send` submits only the new, changed or removed URLs after it. A failed ping only prints a warning, never fails the deploy, and is retried on the next one. The key is the `<32 hex>.txt` file in `apps/site/public`; if you deploy the site on your own domain, replace it with your own. To see the list without sending: `node scripts/indexnow.mjs plan --dry-run`. To switch it off: set `INDEXNOW=0`.

## Known gaps

* **Marketing site video:** `apps/site/public/media/looq-store-demo.mp4` is over 25 MiB, which Cloudflare static assets refuse. The deploy script leaves it out automatically (the page then plays the `.webm`, which Chrome, Edge, Firefox and current Safari play). To include it, re-encode it smaller, for example `ffmpeg -i looq-store-demo.mp4 -vcodec libx264 -crf 30 -preset slow -an looq-store-demo-small.mp4`, or upload it to R2.
* **"Start free" button:** the site sends visitors to `<VITE_ADMIN_URL>/signup`, but no sign-up page exists in the admin yet (the API for it exists). Until it is built, create shops with the `curl` command in the server guide, Step 9.
* **Live preview in the admin:** the storefront accepts the preview bridge only from the admin addresses listed in `VITE_ADMIN_ORIGIN` (exact match). A wildcard such as `*-admin.looqstore.com` needs a small change in `apps/storefront/src/store/StoreProvider.jsx`. The security headers already allow `https://*.looqstore.com` to frame a store.
* **Cloudflare Access (recommended):** to hide the admin pages from the public, add a Zero Trust Access policy for `*-admin.looqstore.com` in the Cloudflare dashboard.
