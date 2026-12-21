import { Link } from "react-router-dom";
import { isInternal, safeWebHref } from "../lib/format";

const INLINE = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g;

function inline(text, onLink) {
  return text.split(INLINE).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
    const m = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (m) {
      const href = safeWebHref(m[2]); // model output is untrusted: in-store path or http(s) only
      if (!href) return m[1];
      const cls = "font-semibold text-accent underline underline-offset-2";
      return isInternal(href)
        ? <Link key={i} to={href} onClick={onLink} className={cls}>{m[1]}</Link>
        : <a key={i} href={href} className={cls} target="_blank" rel="noopener noreferrer nofollow">{m[1]}</a>;
    }
    return part;
  });
}

/** Minimal, safe formatting for assistant text: paragraphs, "- " bullets, **bold**, [links](/internal-or-https). Never HTML. */
export default function RichText({ text, onLink }) {
  const blocks = [];
  let list = null;
  String(text || "").split("\n").forEach((raw, i) => {
    const line = raw.trimEnd();
    const b = line.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
    if (b) {
      if (!list) { list = { type: "ul", items: [] }; blocks.push(list); }
      list.items.push(b[1]);
    } else {
      list = null;
      if (line.trim()) blocks.push({ type: "p", text: line, key: i });
    }
  });
  return (
    <div className="space-y-2 break-words">
      {blocks.map((b, i) => b.type === "ul"
        ? <ul key={i} className="list-disc space-y-1 pl-5">{b.items.map((it, j) => <li key={j}>{inline(it, onLink)}</li>)}</ul>
        : <p key={i}>{inline(b.text, onLink)}</p>)}
    </div>
  );
}
