/**
 * Small, safe Markdown renderer for owner pages. Output is React elements only: there is no HTML path at all
 * (no dangerouslySetInnerHTML, raw `<tags>` stay literal text). Links are limited to http, https, mailto and tel.
 *
 * Supported: # headings (1-4), paragraphs, **bold**, *italic*, `-`/`*` lists, `1.` lists, [links](url), line breaks
 * (a single newline inside a paragraph is a <br>), `\` escapes.
 */
import { Fragment } from "react";
import { Link } from "react-router-dom";

const MAX_DEPTH = 4;

const hrefOk = (u) => {
  const s = String(u || "").trim();
  if (/^(https?:|mailto:|tel:)/i.test(s)) {
    try { new URL(s); return s; } catch { return ""; }
  }
  if (s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") && !/[\u0000-\u001f\u007f]/.test(s)) return s; // in-store links such as /p/returns
  return "";
};

const linkCls = "font-medium text-ink underline underline-offset-2 hover:text-accent";

/** Index of the next unescaped `delim` at or after `from` (backslash escapes are skipped), or -1. */
function closer(s, delim, from) {
  for (let j = from; j < s.length; j += 1) {
    if (s[j] === "\\") { j += 1; continue; }
    if (s.startsWith(delim, j)) return j;
  }
  return -1;
}

/** Inline parse: returns an array of strings / elements. */
function inline(src, depth = 0, keyBase = "i") {
  const out = [];
  let buf = "";
  let n = 0;
  const flush = () => { if (buf) { out.push(buf); buf = ""; } };
  const key = () => `${keyBase}${n++}`;
  const s = String(src);
  for (let i = 0; i < s.length; ) {
    const c = s[i];
    if (c === "\\" && i + 1 < s.length && /[\\`*_{}[\]()#+\-.!<>|~]/.test(s[i + 1])) { buf += s[i + 1]; i += 2; continue; }
    if (depth < MAX_DEPTH) {
      if ((c === "*" || c === "_") && s[i + 1] === c) {
        const end = closer(s, c + c, i + 2);
        if (end > i + 2 && !/^\s|\s$/.test(s.slice(i + 2, end))) {
          flush();
          out.push(<strong key={key()} className="font-semibold text-ink">{inline(s.slice(i + 2, end), depth + 1, `${keyBase}b${n}`)}</strong>);
          i = end + 2;
          continue;
        }
      }
      if ((c === "*" || c === "_") && s[i + 1] !== c && s[i + 1] && !/\s/.test(s[i + 1])) {
        // _ only counts as emphasis at a word edge, so snake_case and urls stay intact
        const edgeOk = c === "*" || !/[A-Za-z0-9]/.test(s[i - 1] || "");
        let end = -1;
        for (let j = i + 1; j < s.length; j += 1) {
          if (s[j] === "\\") { j += 1; continue; }
          if (s[j] === c && s[j + 1] !== c && !/\s/.test(s[j - 1]) && (c === "*" || !/[A-Za-z0-9]/.test(s[j + 1] || ""))) { end = j; break; }
        }
        if (edgeOk && end > i + 1) {
          flush();
          out.push(<em key={key()}>{inline(s.slice(i + 1, end), depth + 1, `${keyBase}e${n}`)}</em>);
          i = end + 1;
          continue;
        }
      }
      if (c === "[") {
        const close = s.indexOf("](", i + 1);
        const end = close > 0 ? s.indexOf(")", close + 2) : -1;
        if (close > 0 && end > close) {
          const label = s.slice(i + 1, close);
          const href = hrefOk(s.slice(close + 2, end));
          if (label.trim() && !label.includes("[")) {
            flush();
            const kids = inline(label, depth + 1, `${keyBase}l${n}`);
            if (!href) out.push(<Fragment key={key()}>{kids}</Fragment>);
            else if (href.startsWith("/")) out.push(<Link key={key()} to={href} className={linkCls}>{kids}</Link>);
            else out.push(<a key={key()} href={href} className={linkCls} {...(/^https?:/i.test(href) ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>{kids}</a>);
            i = end + 1;
            continue;
          }
        }
      }
    }
    buf += c;
    i += 1;
  }
  flush();
  return out;
}

const HEAD = { 1: "mb-4 mt-2 text-[30px] font-extrabold leading-9 tracking-[-0.02em] text-ink sm:text-[36px] sm:leading-[44px]", 2: "mb-1 mt-8 text-title text-ink", 3: "mb-1 mt-6 text-[17px] font-semibold text-ink", 4: "mb-1 mt-5 text-body font-semibold text-ink" };

/** Block parse: headings, lists, paragraphs. */
function blocks(md) {
  const lines = String(md ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let para = [];
  let list = null;
  const endPara = () => { if (para.length) { out.push({ t: "p", lines: para }); para = []; } };
  const endList = () => { if (list) { out.push(list); list = null; } };
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) { endPara(); endList(); continue; }
    const h = /^(#{1,4})\s+(.*?)\s*#*$/.exec(line);
    if (h) { endPara(); endList(); out.push({ t: "h", level: h[1].length, text: h[2] }); continue; }
    const li = /^\s*([-*+]|\d{1,3}[.)])\s+(.*)$/.exec(line);
    if (li) {
      endPara();
      const ordered = /\d/.test(li[1]);
      if (!list || list.ordered !== ordered) { endList(); list = { t: "list", ordered, items: [] }; }
      list.items.push(li[2]);
      continue;
    }
    if (list && /^\s{2,}\S/.test(raw)) { list.items[list.items.length - 1] += ` ${line.trim()}`; continue; } // wrapped list item
    endList();
    para.push(line.trim());
  }
  endPara();
  endList();
  return out;
}

/** true when the Markdown opens with a level-1 heading (the page title). */
export const hasTitle = (md) => /^\s*#\s+\S/.test(String(md ?? ""));

export default function Markdown({ source, className = "" }) {
  const bs = blocks(source);
  return (
    <div className={`text-body text-ink-muted [overflow-wrap:anywhere] ${className}`}>
      {bs.map((b, i) => {
        if (b.t === "h") {
          const Tag = i === 0 && b.level === 1 ? "h1" : `h${Math.min(4, b.level + 1)}`; // a leading "# Title" is the page h1; deeper headings step down one level
          return <Tag key={i} className={HEAD[b.level]}>{inline(b.text, 0, `h${i}`)}</Tag>;
        }
        if (b.t === "list") {
          const L = b.ordered ? "ol" : "ul";
          return <L key={i} className={`mt-3 space-y-1.5 pl-5 ${b.ordered ? "list-decimal" : "list-disc"}`}>{b.items.map((it, j) => <li key={j}>{inline(it, 0, `l${i}-${j}`)}</li>)}</L>;
        }
        return (
          <p key={i} className="mt-3 first:mt-0">
            {b.lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l, 0, `p${i}-${j}`)}</Fragment>)}
          </p>
        );
      })}
    </div>
  );
}

/* ---------- placeholders ---------- */
/** Escape markdown-significant characters in a value so substituted text can't become formatting or links. */
const escMd = (v) => String(v ?? "").replace(/[\\`*_[\]()<>#]/g, (c) => `\\${c}`);

/**
 * Substitute {{store_name}}-style fields in page Markdown. Values are escaped. A line whose placeholders are ALL empty is
 * dropped (e.g. "Phone: {{contact_phone}}" with no phone); unknown placeholders are removed.
 */
export function fillPage(md, vars) {
  const out = [];
  for (const line of String(md ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    let total = 0;
    let empty = 0;
    const text = line.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) => {
      total += 1;
      const v = Object.prototype.hasOwnProperty.call(vars, k.toLowerCase()) ? String(vars[k.toLowerCase()] ?? "").trim() : "";
      if (!v) { empty += 1; return ""; }
      return escMd(v);
    });
    if (total > 0 && empty === total) continue;
    out.push(total > 0 ? text.replace(/(?:,\s*)+$/, "").replace(/,\s*,/g, ",") : text);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
