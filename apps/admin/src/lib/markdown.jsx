import { Fragment } from "react";

/**
 * Small, safe Markdown preview. Everything is rendered as React elements, so text is always escaped and
 * raw HTML in the source is shown literally. Supported: # headings, paragraphs (single newline = line break),
 * - / * / 1. lists, > quotes, --- rules, **bold**, *italic*, `code`, [text](link).
 * Links: only https, http, mailto, tel, "/path" and "#anchor" are made clickable; anything else stays plain text.
 */

export const PAGE_PLACEHOLDERS = [
  { key: "store_name", label: "Store name", field: "storeName" },
  { key: "contact_email", label: "Contact email", field: "contact.email" },
  { key: "contact_phone", label: "Contact phone", field: "contact.phone" },
  { key: "contact_address", label: "Contact address", field: "contact.address" },
  { key: "contact_hours", label: "Opening hours", field: "contact.hours" },
  { key: "site_url", label: "Site URL", field: null },
];

const get = (obj, path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);

/** Replace {{placeholders}} with real values. Unset values show a visible "(not set)" marker; unknown names are left as written. */
export function resolvePlaceholders(text, values) {
  return String(text || "").replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, key) => {
    if (!(key in values)) return m;
    const v = String(values[key] ?? "").trim();
    return v || `(${key.replace(/_/g, " ")} not set)`;
  });
}

export function pagePlaceholderValues(config, siteUrl) {
  const v = {};
  PAGE_PLACEHOLDERS.forEach((p) => { v[p.key] = p.field ? get(config, p.field) : siteUrl; });
  return v;
}

export const safeLink = (href) => {
  const h = String(href || "").trim();
  if (/^(https?:\/\/|mailto:|tel:)[^\s]+$/i.test(h)) return h;
  if (/^\/(?!\/)[^\s]*$/.test(h) || /^#[^\s]*$/.test(h)) return h;
  return "";
};

const INLINE = /\*\*(.+?)\*\*|\*(?!\s)([^*\n]+?)\*|`([^`\n]+?)`|\[([^\]\n]+?)\]\(([^)\s]+)\)/;

function inline(text, keyBase = "i", depth = 0) {
  const out = [];
  let rest = text;
  let n = 0;
  while (rest) {
    const m = depth < 4 ? INLINE.exec(rest) : null;
    if (!m) { out.push(rest); break; }
    if (m.index > 0) out.push(rest.slice(0, m.index));
    const key = `${keyBase}-${n++}`;
    if (m[1] !== undefined) out.push(<strong key={key} className="font-semibold">{inline(m[1], key, depth + 1)}</strong>);
    else if (m[2] !== undefined) out.push(<em key={key}>{inline(m[2], key, depth + 1)}</em>);
    else if (m[3] !== undefined) out.push(<code key={key} className="rounded bg-tile px-1 py-0.5 text-[0.9em]">{m[3]}</code>);
    else {
      const href = safeLink(m[5]);
      if (!href) out.push(m[0]);
      else {
        const external = /^https?:/i.test(href);
        out.push(<a key={key} href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})} className="text-accent-strong underline underline-offset-2">{inline(m[4], key, depth + 1)}</a>);
      }
    }
    rest = rest.slice(m.index + m[0].length);
  }
  return out.map((node, i) => (typeof node === "string" ? <Fragment key={`t${keyBase}-${i}`}>{node}</Fragment> : node));
}

const lines2 = (text, key) => {
  const parts = text.split("\n");
  return parts.map((l, i) => <Fragment key={`${key}-${i}`}>{i > 0 && <br />}{inline(l, `${key}-${i}`)}</Fragment>);
};

export function parseBlocks(src) {
  const lines = String(src || "").replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  const special = (l) => /^(#{1,6})\s+/.test(l) || /^\s*([-*])\s+/.test(l) || /^\s*\d+[.)]\s+/.test(l) || /^>\s?/.test(l) || /^(-{3,}|\*{3,}|_{3,})\s*$/.test(l);
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    let m = /^(#{1,6})\s+(.*)$/.exec(line);
    if (m) { blocks.push({ t: "h", level: m[1].length, text: m[2].trim() }); i++; continue; }
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { blocks.push({ t: "hr" }); i++; continue; }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, "")); i++; }
      blocks.push({ t: "quote", text: buf.join("\n") });
      continue;
    }
    if (/^\s*([-*])\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*([-*])\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*]\s+/, "")); i++; }
      blocks.push({ t: "ul", items });
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+[.)]\s+/, "")); i++; }
      blocks.push({ t: "ol", items });
      continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !special(lines[i])) { buf.push(lines[i]); i++; }
    if (!buf.length) { buf.push(line); i++; }
    blocks.push({ t: "p", text: buf.join("\n") });
  }
  return blocks;
}

const H = {
  1: "mt-1 text-[1.5rem] font-extrabold leading-8 tracking-tight",
  2: "mt-5 text-[1.2rem] font-bold leading-7",
  3: "mt-4 text-[1.05rem] font-semibold",
  4: "mt-3 text-body font-semibold",
  5: "mt-3 text-label font-semibold",
  6: "mt-3 text-label font-semibold text-ink-muted",
};

export default function MarkdownPreview({ source, className = "" }) {
  const blocks = parseBlocks(source);
  if (!blocks.length) return <p className={`text-body text-ink-muted ${className}`}>Nothing to preview yet.</p>;
  return (
    <div className={`flex flex-col gap-3 text-body leading-6 text-ink ${className}`}>
      {blocks.map((b, i) => {
        const key = `b${i}`;
        if (b.t === "h") { const Tag = `h${Math.min(6, b.level)}`; return <Tag key={key} className={H[b.level]}>{inline(b.text, key)}</Tag>; }
        if (b.t === "hr") return <hr key={key} className="border-border" />;
        if (b.t === "quote") return <blockquote key={key} className="border-l-4 border-border pl-3 text-ink-muted">{lines2(b.text, key)}</blockquote>;
        if (b.t === "ul") return <ul key={key} className="list-disc pl-6">{b.items.map((t, n) => <li key={n}>{inline(t, `${key}-${n}`)}</li>)}</ul>;
        if (b.t === "ol") return <ol key={key} className="list-decimal pl-6">{b.items.map((t, n) => <li key={n}>{inline(t, `${key}-${n}`)}</li>)}</ol>;
        return <p key={key}>{lines2(b.text, key)}</p>;
      })}
    </div>
  );
}
