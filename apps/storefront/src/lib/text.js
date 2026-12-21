/**
 * Safe text helpers for merchant-written copy (descriptions, seller blurbs). The output is always rendered as TEXT NODES
 * (React escapes it), never as HTML: tags are stripped, a handful of entities decoded, list markers normalised to "• ".
 */
const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " ", "&ndash;": "–", "&mdash;": "—", "&rsquo;": "’", "&lsquo;": "‘", "&hellip;": "…" };

export function toPlainText(input) {
  let s = String(input ?? "");
  s = s.replace(/\r\n?/g, "\n");
  s = s.replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ""); // drop script/style bodies entirely
  s = s.replace(/<\s*br\s*\/?>/gi, "\n").replace(/<\/\s*(p|div|h[1-6]|ul|ol|tr)\s*>/gi, "\n\n").replace(/<\s*li[^>]*>/gi, "\n- ");
  s = s.replace(/<[^>]*>/g, ""); // anything left that looks like a tag
  s = s.replace(/&(amp|lt|gt|quot|#39|apos|nbsp|ndash|mdash|rsquo|lsquo|hellip);/g, (m) => ENTITIES[m] ?? m);
  return s;
}

const BULLET = /^\s*(?:[-*•–·]|\d{1,2}[.)])\s+/;

/**
 * Plain text → display text: paragraphs separated by one blank line, bullet-looking lines ("- x", "* x", "• x", "1. x") become "• x".
 * Returns "" when there is nothing to show.
 */
export function formatCopy(input) {
  const lines = toPlainText(input).split("\n").map((l) => l.replace(/[ \t]+$/g, ""));
  const out = [];
  let blank = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { blank = out.length > 0; continue; }
    const isBullet = BULLET.test(raw);
    const prevBullet = out.length > 0 && out[out.length - 1].startsWith("• ");
    if (blank && !(isBullet && prevBullet)) out.push("");
    blank = false;
    out.push(isBullet ? `• ${line.replace(BULLET, "")}` : line);
  }
  return out.join("\n").trim();
}

/** One-line version for meta descriptions. */
export const oneLine = (input, max = 160) => toPlainText(input).replace(/\s+/g, " ").trim().slice(0, max);
