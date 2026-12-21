import { Link } from "react-router-dom";
import { isInternal, safeHref } from "../lib/format";
import Media from "./Media";

const COLS = { 2: "grid-cols-2", 3: "grid-cols-2 md:grid-cols-3", 4: "grid-cols-2 md:grid-cols-4" };

function Cell({ cell, radius }) {
  const href = safeHref(cell.href);
  const body = (
    <>
      <Media media={cell.media} maxWidth={cell.span === 2 ? 900 : 500} sizes={cell.span === 2 ? "(min-width:768px) 50vw, 100vw" : "(min-width:768px) 25vw, 50vw"} alt={cell.title ? "" : cell.media?.alt} />
      {cell.title && (
        <>
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-transparent" aria-hidden="true" />
          <p className="absolute inset-x-0 bottom-0 p-3.5 text-[15px] font-bold leading-5 tracking-[-0.01em] text-white sm:p-5 sm:text-[18px]">{cell.title}</p>
        </>
      )}
    </>
  );
  const cls = `group relative block overflow-hidden bg-tile ${cell.span === 2 ? "col-span-2" : ""} ${radius}`;
  const hover = "[&_img]:transition-transform [&_img]:duration-700 [&_img]:ease-ls-out [@media(hover:hover)]:hover:[&_img]:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2";
  if (!href) return <div className={cls}>{body}</div>;
  const label = cell.title || cell.media?.alt || "Open";
  return isInternal(href) ? <Link to={href} aria-label={label} className={`${cls} ${hover}`}>{body}</Link> : <a href={href} aria-label={label} className={`${cls} ${hover}`} {...(/^https?:/i.test(href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{body}</a>;
}

export default function Mosaic({ section, radius }) {
  const p = section.props || {};
  const cells = (Array.isArray(p.cells) ? p.cells : []).filter((c) => c && (c.media?.url || c.title)).slice(0, 24);
  if (!cells.length) return null;
  const cols = [2, 3, 4].includes(Number(p.columns)) ? Number(p.columns) : 3;
  return (
    <div className={`grid auto-rows-[170px] gap-2.5 sm:auto-rows-[230px] sm:gap-4 lg:auto-rows-[300px] 2xl:auto-rows-[340px] ${COLS[cols]}`}>
      {cells.map((c, i) => <Cell key={i} cell={{ ...c, span: c.span === 2 ? 2 : 1 }} radius={radius} />)}
    </div>
  );
}
