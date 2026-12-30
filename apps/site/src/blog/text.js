// Pure helpers for blog posts: the inline-markup tokenizer, plain-text and markdown output, reading time, validation. No React, no DOM.

/** Inline markup: **bold**, [text](url), and [^n] citations that point at the n-th entry of `sources`. Everything else is literal text. */
const INLINE = /\*\*([^*\n]+?)\*\*|\[\^(\d+)\]|\[([^\]\n]+)\]\(([^)\s]+)\)/g;

export function tokenize(text) {
  const out = [];
  let last = 0;
  String(text).replace(INLINE, (m, bold, cite, label, url, at) => {
    if (at > last) out.push({ t: "text", v: text.slice(last, at) });
    if (bold !== undefined) out.push({ t: "bold", v: bold });
    else if (cite !== undefined) out.push({ t: "cite", n: Number(cite) });
    else out.push({ t: "link", v: label, url });
    last = at + m.length;
    return m;
  });
  if (last < text.length) out.push({ t: "text", v: text.slice(last) });
  return out;
}

/** Only these URL shapes become links; anything else (javascript:, data:, ...) is shown as plain text. */
export const safeUrl = (u) => (/^(https?:\/\/|mailto:|\/(?!\/))/i.test(u) ? u : null);
export const isExternal = (u) => /^https?:\/\//i.test(u) && !/^https?:\/\/(www\.)?looqstore\.com(\/|$)/i.test(u);

/** Inline markup to plain text (citations become "[n]"). */
export const inlineText = (text) => tokenize(text).map((k) => (k.t === "cite" ? `[${k.n}]` : k.v)).join("");

/** Inline markup to markdown (kept as is, with citations as [n]). */
export const inlineMd = (text) => tokenize(text).map((k) => (k.t === "bold" ? `**${k.v}**` : k.t === "cite" ? `[${k.n}]` : k.t === "link" ? (safeUrl(k.url) ? `[${k.v}](${k.url})` : k.v) : k.v)).join("");

export const slugify = (s) => inlineText(s).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "section";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2026-12-22" -> "22 December 2026" (no Intl, so the server and the browser always agree). */
export function fmtDate(iso) {
  const [y, m, d] = String(iso).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** All the readable text of a post body, one string per block. */
export function blockTexts(body) {
  const out = [];
  for (const b of body || []) {
    const [kind, v] = b;
    if (kind === "ul" || kind === "ol") out.push(...v.map(inlineText));
    else if (kind === "table") out.push(v.caption || "", ...v.head.map(inlineText), ...v.rows.flat().map((c) => inlineText(String(c))));
    else if (kind === "stats") out.push(...v.map((s) => `${s.value} ${s.label}`));
    else if (kind === "faq") out.push(...v.flat().map(inlineText));
    else out.push(inlineText(v));
  }
  return out.filter(Boolean);
}

export const wordCount = (post) => blockTexts(post.body).join(" ").split(/\s+/).filter(Boolean).length;
export const readingMinutes = (post) => Math.max(1, Math.round(wordCount(post) / 220));

/** Headings (h2) of a post with unique anchor ids, for the table of contents and the h2 elements themselves. */
export function headings(post) {
  const seen = new Map();
  const out = [];
  for (const b of post.body || []) {
    if (b[0] !== "h2") continue;
    let id = slugify(b[1]);
    const n = seen.get(id) || 0;
    seen.set(id, n + 1);
    if (n) id = `${id}-${n + 1}`;
    out.push({ id, text: inlineText(b[1]) });
  }
  return out;
}

/** A post as markdown, for llms-full.txt. Headings are shifted down so the post title is the H2 of the document. */
export function postMarkdown(post) {
  const L = [];
  for (const b of post.body || []) {
    const [kind, v] = b;
    if (kind === "h2") L.push(`### ${inlineMd(v)}`, "");
    else if (kind === "h3") L.push(`#### ${inlineMd(v)}`, "");
    else if (kind === "p") L.push(inlineMd(v), "");
    else if (kind === "ul") L.push(...v.map((x) => `- ${inlineMd(x)}`), "");
    else if (kind === "ol") L.push(...v.map((x, i) => `${i + 1}. ${inlineMd(x)}`), "");
    else if (kind === "quote") L.push(`> ${inlineMd(v)}`, "");
    else if (kind === "callout") L.push(`> **Note:** ${inlineMd(v)}`, "");
    else if (kind === "table") {
      if (v.caption) L.push(`**${inlineMd(v.caption)}**`, "");
      const row = (r) => `| ${r.map((c) => inlineMd(String(c)).replace(/\|/g, "\\|")).join(" | ")} |`;
      L.push(row(v.head), `| ${v.head.map(() => "---").join(" | ")} |`, ...v.rows.map(row), "");
    } else if (kind === "stats") L.push(...v.map((s) => `- **${s.value}** ${s.label}${s.source ? ` (${inlineMd(s.source)})` : ""}`), "");
    else if (kind === "faq") for (const [q, a] of v) L.push(`**${inlineMd(q)}**`, "", inlineMd(a), "");
  }
  if (post.sources?.length) L.push("Sources:", "", ...post.sources.map((s, i) => `${i + 1}. [${s.label}](${s.url})`), "");
  return L.join("\n").trim();
}

const BLOCKS = new Set(["h2", "h3", "p", "ul", "ol", "quote", "callout", "table", "stats", "faq"]);
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));

/** Returns a list of human-readable problems with a post (empty when it is fine). The build fails if there are any. */
export function validatePost(post, file = "") {
  const bad = [];
  const at = `post ${post?.slug || file || "(no slug)"}`;
  const need = (ok, msg) => { if (!ok) bad.push(`${at}: ${msg}`); };
  if (!post || typeof post !== "object") return [`${at}: the module must export default an object`];
  need(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(post.slug || ""), "slug must be lowercase words joined by hyphens");
  need(typeof post.title === "string" && post.title.length > 5, "title is required");
  need(post.seoTitle === undefined || (typeof post.seoTitle === "string" && post.seoTitle.length > 5 && post.seoTitle.length < 60), "seoTitle, when set, must be under 60 characters (it is the whole <title>)");
  need(typeof post.description === "string" && post.description.length >= 50 && post.description.length <= 200, "description is required, 50 to 200 characters (it becomes the meta description)");
  need(isDate(post.date), "date must be YYYY-MM-DD");
  need(post.updated === undefined || (isDate(post.updated) && post.updated >= post.date), "updated must be YYYY-MM-DD and not before date");
  need(post.author && typeof post.author.name === "string", "author.name is required");
  need(Array.isArray(post.tags), "tags must be an array");
  need(Array.isArray(post.sources) && post.sources.every((s) => s && s.label && /^https?:\/\//.test(s.url || "")), "sources must be [{ label, url }] with http(s) urls");
  need(post.cover === undefined || (post.cover.src && post.cover.alt), "cover needs src and alt");
  need(Array.isArray(post.body) && post.body.length > 0, "body must be a non-empty array of blocks");
  const n = post.sources?.length || 0;
  let h2s = 0;
  (post.body || []).forEach((b, i) => {
    const where = `body[${i}] (${b?.[0]})`;
    if (!Array.isArray(b) || !BLOCKS.has(b[0])) return bad.push(`${at}: ${where}: unknown block type`);
    const [kind, v] = b;
    if (kind === "h2") h2s++;
    if (["h2", "h3", "p", "quote", "callout"].includes(kind)) need(typeof v === "string" && v.trim(), `${where}: needs text`);
    if (kind === "ul" || kind === "ol") need(Array.isArray(v) && v.length && v.every((x) => typeof x === "string"), `${where}: needs an array of strings`);
    if (kind === "table") need(v && Array.isArray(v.head) && Array.isArray(v.rows) && v.rows.every((r) => r.length === v.head.length), `${where}: head and rows needed, every row as long as head`);
    if (kind === "stats") need(Array.isArray(v) && v.every((s) => s && s.value && s.label), `${where}: needs [{ value, label, source? }]`);
    if (kind === "faq") need(Array.isArray(v) && v.every((p) => Array.isArray(p) && p.length === 2), `${where}: needs [[question, answer], ...]`);
  });
  need(h2s >= 2, "use at least two h2 headings (they become the table of contents)");
  const used = new Set();
  const scan = (t) => tokenize(String(t)).forEach((k) => { if (k.t === "cite") { used.add(k.n); need(k.n >= 1 && k.n <= n, `citation [^${k.n}] has no matching entry in sources (there are ${n})`); } });
  const all = [];
  for (const b of post.body || []) {
    const v = b[1];
    if (typeof v === "string") all.push(v);
    else if (Array.isArray(v)) all.push(...v.flat(2).map((x) => (x && typeof x === "object" ? [x.label, x.source, x.value].filter(Boolean).join(" ") : x)));
    else if (v && typeof v === "object") all.push(v.caption || "", ...v.head, ...v.rows.flat());
  }
  all.filter((x) => typeof x === "string" || typeof x === "number").forEach(scan);
  return bad;
}
