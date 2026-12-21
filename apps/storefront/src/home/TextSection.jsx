/** Plain text only (never HTML) from the builder. */
export default function TextSection({ section }) {
  const p = section.props || {};
  const body = String(p.body || "").trim();
  if (!body) return null;
  return <p className={`mx-auto max-w-3xl whitespace-pre-line text-[16px] leading-7 sm:text-[18px] sm:leading-8 ${p.align === "center" ? "text-center" : "text-left"}`}>{body}</p>;
}
