// Files for crawlers and AI answer engines, generated at build time: sitemap.xml, robots.txt, llms.txt, llms-full.txt, rss.xml.
// Pure functions of the site data and the blog posts. No React, no DOM.
import { FAQ, FAQ_CATEGORIES } from "./faqData";
import { GITHUB_SERVER_URL, GITHUB_URL, SUPPORT_EMAIL } from "./lib";
import { AI_INTRO, AI_POINTS, DEFINITION, HERO_HEADLINE, HOW_STEPS, LEGAL_SUMMARIES, LICENSE_URL, ORIGIN, OSS_POINTS, PLANS, SELF_HOST_GUIDE_URL, SITE_NAME, SUMMARY, WORKS_WITH_TEXT } from "./siteData";
import { LEGAL_UPDATED_ISO } from "./legalMeta";
import { HOME_UPDATED, PAGES, SIGNUP_UPDATED } from "./pagesMeta.js";
import { POSTS } from "./blog/lib.js";
import { fmtDate, inlineText, postMarkdown, readingMinutes } from "./blog/text.js";

const urlOf = (path) => (path === "/" ? `${ORIGIN}/` : `${ORIGIN}${path}`);
const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const newest = () => POSTS.map((p) => p.updated || p.date).sort().pop();

export function buildSitemap(buildDate) {
  const pages = [
    ["/", [HOME_UPDATED, newest() || HOME_UPDATED].sort().pop()], // the home page lists every post
    ...Object.entries(PAGES).map(([path, p]) => [path, p.updated]),
    ["/blog", newest() || buildDate],
    ...POSTS.map((p) => [`/blog/${p.slug}`, p.updated || p.date]),
    ["/signup", SIGNUP_UPDATED],
    ["/privacy", LEGAL_UPDATED_ISO],
    ["/terms", LEGAL_UPDATED_ISO],
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(([p, d]) => `  <url><loc>${xml(urlOf(p))}</loc><lastmod>${d}</lastmod></url>`).join("\n")}\n</urlset>\n`;
}

const BOTS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "Bingbot", "Googlebot", "CCBot"];
export function buildRobots() {
  return [
    `# ${SITE_NAME}: everything is public and open source. Search engines and AI crawlers are welcome.`,
    "User-agent: *",
    "Allow: /",
    "",
    ...BOTS.flatMap((b) => [`User-agent: ${b}`, "Allow: /", ""]),
    `Sitemap: ${ORIGIN}/sitemap.xml`,
    `# For language models: ${ORIGIN}/llms.txt and ${ORIGIN}/llms-full.txt`,
    "",
  ].join("\n");
}

export function buildLlms() {
  const L = [
    `# ${SITE_NAME}`,
    "",
    `> ${SUMMARY}`,
    "",
    `${DEFINITION}`,
    "",
    "Key facts: licence AGPL-3.0; hosted plan ₹199 per month with no fee per order and no tax added; self-hosting is free; products stay in the seller's own Google Sheet, Excel file, CSV or Medusa store (or are added in the admin); the AI assistant only shows real catalogue products and never takes payment.",
    "",
    "## Product",
    "",
    `- [Home](${urlOf("/")}): what looq store is, how it works in three steps, how orders and payments work, the AI assistant, open source and pricing`,
    `- [Pricing](${urlOf("/pricing")}): Hosted ₹199/month, no tax added (1,000 AI replies a month, no fee per order) or self-host free; how paying and renewal work`,
    `- [Google Sheets online store](${urlOf("/google-sheets-online-store")}): the columns a sheet needs, how it is connected, what is read and written`,
    `- [WhatsApp online store](${urlOf("/whatsapp-online-store")}): how an order reaches the seller's WhatsApp, how payment works, what is not automated`,
    `- [About](${urlOf("/about")}): who builds looq store and where the code is`,
    `- [Contact](${urlOf("/contact")}): support by e-mail`,
    `- [FAQ](${urlOf("/")}#faq): ${FAQ.length} answers on sign-up, orders and payments, the AI, hosting and pricing, and open source`,
    `- [Create your shop](${urlOf("/signup")}): sign up for the hosted version`,
    "",
    "## Documentation and source",
    "",
    `- [Self-host guide](${SELF_HOST_GUIDE_URL}): deploy looq store on your own domain (Cloudflare Workers or Node)`,
    `- [looq-store on GitHub](${GITHUB_URL}): storefront and admin, AGPL-3.0`,
    `- [looq-store-server on GitHub](${GITHUB_SERVER_URL}): the platform server, AGPL-3.0`,
    `- [Licence (AGPL-3.0)](${LICENSE_URL}): what the licence allows`,
    "",
    "## Blog",
    "",
    ...(POSTS.length ? POSTS.map((p) => `- [${inlineText(p.title)}](${urlOf(`/blog/${p.slug}`)}): ${p.description}`) : ["- Posts are on the way. The blog index is at " + urlOf("/blog")]),
    "",
    "## Policies",
    "",
    `- [Privacy policy](${urlOf("/privacy")}): what data is collected, how Google data is used, retention and deletion`,
    `- [Terms of service](${urlOf("/terms")}): terms for using looq store`,
    "",
    "## Optional",
    "",
    `- [llms-full.txt](${ORIGIN}/llms-full.txt): the full text of these pages in one file`,
    `- [Sitemap](${ORIGIN}/sitemap.xml)`,
    `- Contact: ${SUPPORT_EMAIL}`,
    "",
  ];
  return L.join("\n");
}

export function buildLlmsFull() {
  const hosted = PLANS[0];
  const self = PLANS[1];
  const L = [
    `# ${SITE_NAME}`,
    "",
    `> ${SUMMARY}`,
    "",
    `Website: ${ORIGIN}/ · Contact: ${SUPPORT_EMAIL} · Source: ${GITHUB_URL} and ${GITHUB_SERVER_URL}`,
    "",
    "## What is looq store?",
    "",
    DEFINITION,
    "",
    `Headline on the home page: "${HERO_HEADLINE}"`,
    "",
    `Works with: ${WORKS_WITH_TEXT}.`,
    "",
    "## The problem it solves",
    "",
    "Many small sellers sell in DMs and chats. Orders get lost in conversations, stock lives in a spreadsheet nobody trusts, and a custom website costs weeks of work plus monthly bills for plugins, hosting and a payment gateway they may not need. looq store gives them a real shop from the sheet they already keep.",
    "",
    "## How it works: live in three steps",
    "",
    ...HOW_STEPS.flatMap((s, i) => [`${i + 1}. **${s.title}.** ${s.text}`]),
    "",
    "## Getting paid: no payment gateway needed",
    "",
    "By default, Buy now sends the product, its link and the shopper's address to the seller's WhatsApp or Telegram, and the seller agrees payment with the shopper there. A seller can add their own UPI QR, or connect their own Stripe or Razorpay keys for full checkout. Payments go straight from the customer to the seller; looq store takes no cut and charges no fee per order.",
    "",
    "## AI shopping assistant",
    "",
    AI_INTRO,
    "",
    ...AI_POINTS.map(([t, d]) => `- **${t}.** ${d}`),
    "",
    "## Your brand",
    "",
    "Sellers add their name, logo and colour and pick a home layout; the admin shows the same live preview as the website's branding playground.",
    "",
    "## Open source and self-hosting",
    "",
    "The storefront, the admin and the platform server are open source under AGPL-3.0. Use the hosted version on yourname.looqstore.com, or self-host the whole thing and put it on your own domain.",
    "",
    ...OSS_POINTS.map(([t, d]) => `- **${t}.** ${d}`),
    "",
    `Repositories: ${GITHUB_URL} (storefront and admin), ${GITHUB_SERVER_URL} (server). Self-host guide: ${SELF_HOST_GUIDE_URL}. Licence: ${LICENSE_URL}`,
    "",
    "## Pricing",
    "",
    "No commission on sales. Payments go straight to the seller.",
    "",
    `### ${hosted.name}: ${hosted.price} ${hosted.per}`,
    "",
    hosted.note,
    "",
    ...hosted.items.map((x) => `- ${x}`),
    "",
    `### ${self.name}: ${self.price}`,
    "",
    self.note,
    "",
    ...self.items.map((x) => `- ${x}`),
    "",
    `Need more AI replies, several shops or help setting up? Write to ${SUPPORT_EMAIL}.`,
    "",
    "## FAQ",
    "",
    ...FAQ_CATEGORIES.flatMap((c) => [`### ${c.label}`, "", ...FAQ.filter((f) => f.cat === c.key).flatMap((f) => [`**${f.q}**`, "", f.a, ""])]),
    "## Privacy policy (summary)",
    "",
    LEGAL_SUMMARIES.privacy,
    "",
    `Full text: ${urlOf("/privacy")}`,
    "",
    "## Terms of service (summary)",
    "",
    LEGAL_SUMMARIES.terms,
    "",
    `Full text: ${urlOf("/terms")}`,
    "",
    "## Blog",
    "",
  ];
  if (!POSTS.length) L.push("Posts are on the way.", "");
  for (const p of POSTS) {
    L.push(
      `## ${inlineText(p.title)}`,
      "",
      `URL: ${urlOf(`/blog/${p.slug}`)}`,
      `Published: ${p.date}${p.updated ? ` · Updated: ${p.updated}` : ""} · Author: ${p.author.name} · ${readingMinutes(p)} min read${p.tags?.length ? ` · Tags: ${p.tags.join(", ")}` : ""}`,
      "",
      `> ${p.description}`,
      "",
      postMarkdown(p),
      "",
    );
  }
  return L.join("\n");
}

export function buildRss(buildDate) {
  const items = POSTS.map((p) => `    <item>
      <title>${xml(inlineText(p.title))}</title>
      <link>${urlOf(`/blog/${p.slug}`)}</link>
      <guid isPermaLink="true">${urlOf(`/blog/${p.slug}`)}</guid>
      <pubDate>${new Date(`${p.date}T00:00:00Z`).toUTCString()}</pubDate>
      <description>${xml(p.description)}</description>
${(p.tags || []).map((t) => `      <category>${xml(t)}</category>`).join("\n")}
    </item>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${SITE_NAME} blog</title>
    <link>${urlOf("/blog")}</link>
    <description>Guides and data for small sellers in India selling online.</description>
    <language>en-IN</language>
    <lastBuildDate>${new Date(`${newest() || buildDate}T00:00:00Z`).toUTCString()}</lastBuildDate>
    <atom:link href="${ORIGIN}/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}
