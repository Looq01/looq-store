import { Link } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";

export default function SectionHeading({ eyebrow, title, to, cta = "View all", className = "" }) {
  return (
    <div className={`mb-5 flex items-end justify-between gap-4 sm:mb-7 ${className}`}>
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">{eyebrow}</p>}
        <h2 className="text-[22px] font-extrabold leading-7 tracking-[-0.02em] text-ink sm:text-[28px] sm:leading-9">{title}</h2>
      </div>
      {to && (
        <Link to={to} className="group inline-flex shrink-0 items-center gap-1 rounded-pill text-label font-semibold text-ink hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
          {cta}
          <ArrowRight size={14} weight="bold" className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
