# looq store: marketing site

The public landing page for looq store (`npm run dev:site`, http://localhost:5175). Static, except the `/signup` page, which calls the platform API.

- The "Start free" buttons go to `/signup` (`src/Signup.jsx`). `VITE_API_URL` sets the platform API it talks to (default https://api.looqstore.com).
- Sections: hero with the animated store film, works-with marquee, the problem, how it works (3 animated steps),
  getting paid (WhatsApp / Telegram / UPI QR / own gateway), AI assistant, a live branding playground, the product tour
  video, open source and self-hosting, pricing, FAQ.
- `public/media/looq-store-demo.{mp4,webm}` is the recorded product tour (real admin + storefront), with
  `looq-store-poster.jpg`.
- Hosted stores live on a looq subdomain (`name.looq.app`); your own domain needs self-hosting.

## SEO, GEO and the blog

- `npm run build` = browser bundle + a server bundle + `scripts/prerender.mjs`, which writes a static HTML file for every route
  (`/`, `/pricing`, `/google-sheets-online-store`, `/whatsapp-online-store`, `/about`, `/contact`, `/blog`, `/blog/<slug>`, `/privacy`, `/terms`, `/signup`) with per-page title, description, canonical, Open Graph / Twitter tags and JSON-LD,
  and generates `sitemap.xml`, `robots.txt`, `llms.txt`, `llms-full.txt` and `rss.xml` in `dist/`. The React app hydrates the HTML in the browser.
- Page facts (price, licence, FAQ, steps) live in `src/siteData.js` and `src/faqData.js`, so the visible page, the JSON-LD and llms.txt can't drift.
- Standalone pages: title, description and `lastmod` date in `src/pagesMeta.js` (bump the date when the page text changes), content in `src/pages/`.
- Blog: see `src/blog/README.md`.
- `public/og.png` (1200x630) and the PNG icons were rendered from an HTML card with Playwright; re-render them if the tagline or brand changes.
