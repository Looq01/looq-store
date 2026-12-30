# looq store — frontend repo

Read this before changing anything. It is the map agents keep re-deriving.

## What this is

An open-source (AGPL-3.0) shop builder for very small sellers. A seller points it at a
Google Sheet, an Excel/CSV link, a Medusa store, or types products into the admin, and
gets a storefront at `theirshop.looqstore.com`. Orders land in their WhatsApp or Telegram.
An AI assistant answers shoppers from the real catalogue only, and never takes payment.

- Hosted plan: **₹199 a month. The price is the whole price — no tax is added to it.**
  Never write "+ GST" next to our own price. Competitors' tax facts are fine when cited.
- Self-hosting is free and is the only way to use a custom domain.
- GitHub org `Looq01`. Every repo is public, so **nothing secret may be committed here**.
- It is built by **one person**. Never write "our team" or imply a company.

## Repos

| Repo | What |
|---|---|
| `looq-store` (this one) | `apps/site`, `apps/storefront`, `apps/admin`, `packages/shared` |
| `looq-store-server` | the Cloudflare Worker API (`looq-store-api`), D1, KV |

Sibling path: `../looq-store-server`.

## The four Workers

All on Cloudflare free tier. **Multi-tenant by wildcard route — one deploy updates every
shop. There is no per-tenant Worker.**

| Worker | Routes | Notes |
|---|---|---|
| `looq-site` | `looqstore.com` (custom domain), `www.looqstore.com/*` | marketing site, static assets, `not_found_handling: "404-page"`, pages are **prerendered** |
| `looq-storefront` | `*.looqstore.com/*` | every seller's shop; a Worker runs in front of the assets (see below) |
| `looq-admin` | `*-admin.looqstore.com/*`, `admin.looqstore.com/*` | seller admin |
| `looq-store-api` | `api.looqstore.com/*`, `*.looqstore.com/api/*`, `/store/*`, `/webhooks/*`, `*-admin.looqstore.com/api/*` | lives in the other repo |

`www` → apex is a **Cloudflare Redirect Rule** (301, query preserved), not a Worker.

## Deploying

From the repo root:

```
npm run deploy:cf:site         # builds, prerenders, prepares, wrangler deploy
npm run deploy:cf:storefront
npm run deploy:cf:admin
npm run deploy:cf              # all three
```

Needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment.
`scripts/cloudflare-prepare.mjs` runs between build and deploy: it strips the SPA
catch-all from `_redirects` but **keeps real redirect rules**. Don't "tidy" that away.

The API must be deployed before the storefront when the service binding changes.

## apps/storefront — the Worker in front of the assets

`apps/storefront/worker/` runs for everything except `/assets/*` (`run_worker_first`).
It fetches shop data from `looq-store-api` over a **service binding** (`env.API`),
forwarding the original `Host`, and uses `HTMLRewriter` to inject per-shop title,
canonical, OG/Twitter tags, JSON-LD and visible HTML into the built shell. It also
serves each shop's `/robots.txt`, `/sitemap.xml` and `/favicon.ico`.

Rules that must not be broken:

- **It must never return 500.** If the API is slow or down, fall through to the plain
  shell. There are timeouts (2.5s per call, 4s per page) for exactly this.
- **Sample-data, unpaid, demo and unknown shops are `noindex`** — meta tag *and*
  `X-Robots-Tag`. Only a paid shop with its own real catalogue is indexable. A sample
  shop must stay noindex even if a later API call fails.
- **The Worker HTML and the React app must say the same thing.** React uses
  `createRoot`, so it replaces the server HTML rather than hydrating it; if the two
  disagree, the page visibly changes after load. `worker/test/pages.test.mjs` reads
  `apps/storefront/src` to enforce this — re-run it after touching either side.
- Escape every piece of shop-supplied text. Shop names are user input.
- Add a route to `App.jsx` and you must add it to `worker/routes.js`, or it 404s.

Tests: `node --test apps/storefront/worker/test/*.test.mjs`.

## Conventions

- **Commits stay local. Never push** — the owner pushes himself, gradually.
- Small, natural commit messages. **No AI/Claude attribution, ever** (a commit-msg hook
  enforces it). Stage explicit paths, never `git add -A`.
- **Preserve each file's existing line endings** (this repo mixes CRLF and LF). Python
  patch scripts must read bytes and detect the newline, or `str.replace` silently fails.
- Prices in examples: **dollars**, not rupees — the audience is global.
- **Never invent** customers, reviews, ratings, testimonials or statistics. At the time
  of writing there are 2 shops and 1 paying customer. Say nothing that implies more.

## Gotchas that have cost time

- Workers Static Assets `_redirects` allows **relative URLs only**. A cross-host
  redirect (`https://www.…`) fails the deploy. Use a Cloudflare Redirect Rule.
- Admin auth lives in `sessionStorage` (`looq.accessToken`, `looq.authMode`), so
  Playwright's `storageState` does **not** carry a login.
- `apps/site` pages are prerendered: check the built HTML on disk, not just the dev
  server, or you will "verify" something that isn't in the output.
- `apps/site` imports only `styles.css` from `packages/shared`, nothing else.
- A fresh Banner section fails `validateSection()` until it has media; Products sections
  are valid immediately.
