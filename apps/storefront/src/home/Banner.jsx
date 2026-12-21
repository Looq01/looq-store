import { Link } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import { isInternal, safeHref } from "../lib/format";
import Media from "./Media";

const HEIGHT = { sm: "h-[140px] sm:h-[200px] lg:h-[240px]", md: "h-[180px] sm:h-[260px] lg:h-[340px]", lg: "h-[240px] sm:h-[360px] lg:h-[460px]" };

export default function Banner({ section, radius }) {
  const p = section.props || {};
  if (!p.media?.url) return null;
  const href = safeHref(p.href);
  const inner = (
    <>
      <Media media={p.media} maxWidth={1600} sizes="(min-width:1600px) 1600px, 100vw" alt={section.title ? "" : p.media.alt} />
      {(section.title || section.subtitle || p.cta) && (
        <>
          <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/15 to-transparent" aria-hidden="true" />
          <div className="absolute inset-0 flex flex-col items-start justify-center gap-2 p-5 text-white sm:p-10">
            {section.title && <p className="max-w-lg text-[22px] font-extrabold leading-7 tracking-[-0.02em] sm:text-[34px] sm:leading-10">{section.title}</p>}
            {section.subtitle && <p className="max-w-md text-body opacity-90">{section.subtitle}</p>}
            {p.cta && <span className="mt-2 inline-flex h-10 items-center gap-2 rounded-[10px] bg-white px-5 text-label font-semibold text-black">{p.cta}<ArrowRight size={16} weight="bold" aria-hidden="true" /></span>}
          </div>
        </>
      )}
    </>
  );
  const cls = `relative block w-full overflow-hidden bg-tile ${HEIGHT[p.height] || HEIGHT.md} ${radius}`;
  if (!href) return <div className={cls}>{inner}</div>;
  const label = section.title || p.media.alt || p.cta || "Open banner";
  return isInternal(href)
    ? <Link to={href} aria-label={label} className={`${cls} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2`}>{inner}</Link>
    : <a href={href} aria-label={label} className={cls} {...(/^https?:/i.test(href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{inner}</a>;
}
