/**
 * Escaping and tag building. EVERY piece of shop-supplied text goes through `esc` (HTML text and quoted attributes) or `jsonLd`
 * (inside <script type="application/ld+json">) before it reaches the page.
 */
const ENT = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (v) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"']/g, (c) => ENT[c]);

/** JSON that cannot close its <script> element or open a comment: < > & and the JS line separators are written as \uXXXX. */
export const jsonLd = (data) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`)}</script>`;

/** An absolute http(s) URL for og:image / JSON-LD / <img>, or "" (data:, javascript: and junk are dropped). */
export function absUrl(v, origin) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  try {
    const u = new URL(s, origin);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch { return ""; }
}

export const encodePath = (p) => String(p).split("/").map(encodeURIComponent).join("/");

/** The <head> tags of one page. `meta.image` must already be absolute. */
export function headTags(meta) {
  const { title, description, canonical, image, type = "website", siteName, noindex, ld = [] } = meta;
  const out = [`<title>${esc(title)}</title>`];
  const tag = (attr, key, value) => { if (value) out.push(`<meta ${attr}="${key}" content="${esc(value)}" />`); };
  tag("name", "description", description);
  if (noindex) tag("name", "robots", "noindex");
  if (canonical) {
    out.push(`<link rel="canonical" href="${esc(canonical)}" />`);
    tag("property", "og:type", type);
    tag("property", "og:site_name", siteName);
    tag("property", "og:title", title);
    tag("property", "og:description", description);
    tag("property", "og:url", canonical);
    tag("property", "og:image", image);
    tag("name", "twitter:card", image ? "summary_large_image" : "summary");
    tag("name", "twitter:title", title);
    tag("name", "twitter:description", description);
    tag("name", "twitter:image", image);
  }
  for (const d of ld) out.push(jsonLd(d));
  return out.join("\n");
}

/* ------------------------------ body pieces ------------------------------ */
const A = "color:inherit;text-decoration:underline";
export const link = (href, label) => `<a href="${esc(href)}" style="${A}">${esc(label)}</a>`;
export const h1 = (text) => `<h1 style="font-size:1.75rem;line-height:1.2;margin:.5rem 0">${esc(text)}</h1>`;
export const h2 = (text) => `<h2 style="font-size:1.2rem;margin:1.5rem 0 .5rem">${esc(text)}</h2>`;
export const para = (text) => (text ? `<p style="white-space:pre-line;margin:.5rem 0">${esc(text)}</p>` : "");

/** Wrapper for everything put inside #root. React's createRoot replaces it on its first render. */
export const page = (parts) =>
  `<div data-ssr style="max-width:72rem;margin:0 auto;padding:1.5rem 1rem;font-family:Inter,system-ui,sans-serif;line-height:1.5;color:#111;background:#fff">${parts.filter(Boolean).join("\n")}</div>`;

/** Previous / next links of a paginated listing. Page 1 is the plain path: it has no ?page. */
export function pager(path, page, pages) {
  if (pages < 2) return "";
  const href = (n) => (n === 1 ? path : `${path}?page=${n}`);
  const a = (n, rel, label) => `<a href="${esc(href(n))}" rel="${rel}" style="${A}">${label}</a>`;
  return `<nav aria-label="Pagination" style="display:flex;flex-wrap:wrap;gap:1rem;margin:1.5rem 0">${page > 1 ? a(page - 1, "prev", "Previous page") : ""}<span>Page ${page} of ${pages}</span>${page < pages ? a(page + 1, "next", "Next page") : ""}</nav>`;
}

export const breadcrumbNav = (items) =>
  `<nav aria-label="Breadcrumb"><ol style="display:flex;flex-wrap:wrap;gap:.5rem;list-style:none;padding:0;margin:0 0 1rem">${items
    .map((c, i) => `<li>${i ? "› " : ""}${c.href ? link(c.href, c.name) : `<span aria-current="page">${esc(c.name)}</span>`}</li>`)
    .join("")}</ol></nav>`;

export const breadcrumbLd = (items, origin) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: `${origin}${c.href || c.path}` })),
});

export const linkList = (items, label) =>
  items.length ? `<nav aria-label="${esc(label)}"><ul style="display:flex;flex-wrap:wrap;gap:1rem;list-style:none;padding:0">${items.map((c) => `<li>${link(c.href, c.name)}</li>`).join("")}</ul></nav>` : "";

/* ------------------------------ owner pages (Markdown) ------------------------------ */
const hrefOk = (s) => /^(https?:|mailto:|tel:)/i.test(s) || (s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") && !/[\u0000-\u001f\u007f]/.test(s));

/**
 * The same block rules as src/lib/markdown.jsx (headings, lists, paragraphs, bold, links) and the same placeholder rule
 * (a line whose placeholders are all empty is dropped). Values are swapped for markers first, so they are never read as Markdown.
 */
export function markdownHtml(md, vars) {
  const values = [];
  const lines = [];
  for (const line of String(md ?? "").replace(/[\uE000\uE001]/g, "").replace(/\r\n?/g, "\n").split("\n")) {
    let total = 0, empty = 0;
    const text = line.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) => {
      total += 1;
      const v = Object.prototype.hasOwnProperty.call(vars, k.toLowerCase()) ? String(vars[k.toLowerCase()] ?? "").trim() : "";
      if (!v) { empty += 1; return ""; }
      values.push(v);
      return `\uE000${values.length - 1}\uE001`;
    });
    if (total > 0 && empty === total) continue;
    // as fillPage (lib/markdown.jsx): an empty field must not leave its comma behind
    lines.push(total > 0 ? text.replace(/(?:,\s*)+$/, "").replace(/,\s*,/g, ",") : text);
  }
  const fill = (s, f = (v) => v) => s.replace(/\uE000(\d+)\uE001/g, (_, i) => f(values[Number(i)] ?? ""));
  const inline = (s) => {
    let out = "", last = 0;
    const re = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;
    // bold and italic are read before the shop's values go in, so a value is never read as Markdown
    const plain = (t) => fill(esc(t.replace(/\\([\\`*_{}[\]()#+\-.!<>|~])/g, "$1"))
      .replace(/(\*\*|__)(?!\s)(.+?)(?<!\s)\1/g, "<strong>$2</strong>")
      .replace(/\*(?![\s*])([^*]+?)(?<!\s)\*/g, "<em>$1</em>")
      .replace(/(?<![A-Za-z0-9])_(?![\s_])([^_]+?)(?<!\s)_(?![A-Za-z0-9])/g, "<em>$1</em>"), esc);
    for (let m; (m = re.exec(s)); last = re.lastIndex) {
      const href = fill(m[2]).trim();
      out += plain(s.slice(last, m.index)) + (hrefOk(href) ? `<a href="${esc(href)}" rel="nofollow" style="${A}">${plain(m[1])}</a>` : plain(m[1]));
    }
    return out + plain(s.slice(last));
  };
  const out = [];
  let par = [], list = null;
  const endPara = () => { if (par.length) { out.push(`<p>${par.map(inline).join("<br />")}</p>`); par = []; } };
  const endList = () => { if (list) { out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.tag}>`); list = null; } };
  let first = true;
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) { endPara(); endList(); continue; }
    const h = /^(#{1,4})\s+(.*?)\s*#*$/.exec(line);
    if (h) {
      endPara(); endList();
      const tag = first && h[1].length === 1 ? "h1" : `h${Math.min(4, h[1].length + 1)}`;
      out.push(`<${tag}>${inline(h[2])}</${tag}>`);
      first = false;
      continue;
    }
    first = false;
    const li = /^\s*([-*+]|\d{1,3}[.)])\s+(.*)$/.exec(line);
    if (li) {
      endPara();
      const tag = /\d/.test(li[1]) ? "ol" : "ul";
      if (!list || list.tag !== tag) { endList(); list = { tag, items: [] }; }
      list.items.push(li[2]);
      continue;
    }
    endList();
    par.push(line.trim());
  }
  endPara(); endList();
  return { html: out.join("\n"), summary: fill(lines.filter((l) => l.trim() && !/^\s*#/.test(l)).join(" ")).replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_\\]/g, "").replace(/\s+/g, " ").trim() };
}
