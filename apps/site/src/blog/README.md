# Blog format

Posts are plain JS objects, one file per post: `src/blog/posts/<slug>.js`. To publish one, import it in `src/blog/index.js` and add it to the `posts` array.
`npm run build` then writes `dist/blog/<slug>.html` (full HTML, no JavaScript needed to read it), adds it to `/blog`, `sitemap.xml`, `rss.xml`,
`llms.txt` and `llms-full.txt`, and emits its `BlogPosting` (+ `BreadcrumbList`, + `FAQPage` if it has a `faq` block) JSON-LD.
The build **fails with a list of problems** if a post is malformed (bad date, missing source for a citation, ragged table, ...).

A full worked example that uses every block: `src/blog/example-post-format.js.txt` (copy it into `posts/` as `.js` to preview, remove it before shipping).

```js
export default {
  slug: "gst-on-small-online-shops",            // lowercase-words-with-hyphens; becomes /blog/<slug>
  title: "GST for a small online shop in India", // h1 (and <title>, with the site name added, when there is no seoTitle)
  seoTitle: "Work out GST for your small online shop",     // optional, under 60 characters: <title>, og:title and twitter:title, used exactly as written
  description: "50 to 200 characters. Becomes the meta description, the card text and the lead paragraph.",
  date: "2026-12-22",                            // YYYY-MM-DD
  updated: "2027-01-10",                         // optional, YYYY-MM-DD, not before date
  author: { name: "looq store", url: "https://looqstore.com" }, // "looq store" = Organization; any other name = Person (url optional)
  tags: ["gst", "india"],                        // related posts are picked by shared tags
  cover: { src: "/media/blog/gst.png", alt: "..." }, // optional, 1200x630; also the og:image. Without it the site card /og.png is used
  sources: [{ label: "CBIC: GST rates", url: "https://..." }], // numbered 1..n; cite with [^1]. Shown as a "Sources" list and as JSON-LD `citation`
  body: [ /* blocks, below */ ],
};
```

## Blocks

Every block is an array `[type, value]`. Use at least two `h2` (they make the table of contents).

| Block | Value |
| --- | --- |
| `["h2", text]`, `["h3", text]` | headings (h2 gets an anchor and appears in the table of contents) |
| `["p", text]` | paragraph |
| `["ul", [text, ...]]`, `["ol", [text, ...]]` | lists |
| `["quote", text]` | pull quote |
| `["callout", text]` | highlighted note |
| `["table", { caption?, head: [...], rows: [[...], ...] }]` | table; every row as long as `head`; scrolls sideways on phones |
| `["stats", [{ value, label, source? }]]` | big-number tiles (1 to 3 per block looks best) |
| `["faq", [[question, answer], ...]]` | Q&A list; also emitted as `FAQPage` JSON-LD for the post |

## Inline text

Every text value supports only this, and nothing else (everything else is escaped, so `<b>` shows as text):

- `**bold**`
- `[link text](https://example.com)`; also `/relative` paths and `mailto:`. External links get `target="_blank" rel="noopener"`.
- `[^2]` citation: a superscript link to entry 2 of `sources`. The build fails if the number doesn't exist.

## Data-driven posts

Put the number in a `stats` block or a `table`, cite the source with `[^n]` in the same block (or the `source` field of a stat), and keep the
claim as narrow as the source. Don't invent figures, users, ratings or testimonials.
