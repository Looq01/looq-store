import { isHex } from "../lib/util";

const GAPS = { compact: "gap-x-1 gap-y-1.5", comfortable: "gap-x-1.5 gap-y-3", spacious: "gap-x-2.5 gap-y-5" };

/** Tiny, non-interactive rendition of the storefront header / hero / footer driven by the draft config. */
export default function StorePreview({ cfg }) {
  const accent = isHex(cfg.accent) ? cfg.accent : "#d6001c";
  const cols = cfg.footer.columns.filter((c) => c.title || c.links.some((l) => l.label));
  const socials = Object.entries(cfg.social).filter(([, v]) => v);
  return (
    <div
      aria-label="Storefront preview"
      role="img"
      style={{ "--ls-accent": accent, "--ls-accent-soft": `color-mix(in srgb, ${accent} 12%, transparent)` }}
      className="pointer-events-none select-none overflow-hidden rounded-card border border-border bg-surface text-[10px] leading-snug text-ink"
    >
      {cfg.announcement && <div className="bg-ink px-3 py-1.5 text-center font-medium text-bg">{cfg.announcement}</div>}

      <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
        <div className="flex items-center gap-1.5">
          {cfg.logoUrl ? <img src={cfg.logoUrl} alt="" className="h-5 max-w-[64px] object-contain" /> : null}
          <span className="text-[12px] font-extrabold tracking-tight">{cfg.storeName || "Your store"}</span>
        </div>
        <div className="flex gap-2 text-ink-muted"><span>Women</span><span>Men</span><span>Sale</span></div>
      </div>

      <div className="relative h-36 overflow-hidden bg-tile">
        {cfg.hero.imageUrl && <img src={cfg.hero.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/30 to-transparent" />
        <div className="relative flex h-full max-w-[75%] flex-col justify-center gap-1 px-3 text-white">
          {cfg.hero.eyebrow && <span className="text-[8px] font-semibold uppercase tracking-widest text-white/80">{cfg.hero.eyebrow}</span>}
          <span className="text-[15px] font-extrabold leading-tight">{cfg.hero.title || "Your headline"}</span>
          {cfg.hero.subtitle && <span className="line-clamp-2 text-white/80">{cfg.hero.subtitle}</span>}
          {cfg.hero.cta && <span className="mt-1 w-fit rounded-pill bg-accent px-2.5 py-1 font-semibold text-white">{cfg.hero.cta}</span>}
        </div>
      </div>

      <div className={`grid grid-cols-3 p-3 ${GAPS[cfg.layout?.density] || GAPS.comfortable}`}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i}>
            <div className="aspect-[4/5] rounded-tile bg-tile" />
            <div className="mt-1 h-1.5 w-3/4 rounded-pill bg-border" />
            <div className="mt-1 h-1.5 w-1/3 rounded-pill bg-accent-soft" />
          </div>
        ))}
      </div>

      <footer className="border-t border-border bg-tile px-3 py-3">
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-1">
            <p className="text-[11px] font-extrabold">{cfg.storeName || "Your store"}</p>
            {cfg.tagline && <p className="mt-0.5 text-ink-muted">{cfg.tagline}</p>}
          </div>
          {(cols.length ? cols : [{ title: "Shop", links: [{ label: "New in" }, { label: "Sale" }] }, { title: "Help", links: [{ label: "Track order" }, { label: "Contact" }] }]).slice(0, 2).map((c, i) => (
            <div key={i}>
              <p className="font-semibold">{c.title || "Links"}</p>
              <ul className="mt-0.5 flex flex-col gap-0.5 text-ink-muted">
                {c.links.filter((l) => l.label).slice(0, 4).map((l, n) => <li key={n}>{l.label}</li>)}
              </ul>
            </div>
          ))}
        </div>
        {(cfg.contact.email || cfg.contact.phone || cfg.contact.address || cfg.contact.hours) && (
          <p className="mt-2 text-ink-muted">{[cfg.contact.email, cfg.contact.phone, cfg.contact.address, cfg.contact.hours].filter(Boolean).join(" · ")}</p>
        )}
        {cfg.footer.newsletter && (
          <div className="mt-2 flex gap-1"><span className="flex-1 rounded-pill border border-border bg-surface px-2 py-1 text-ink-muted">Your email</span><span className="rounded-pill bg-ink px-2.5 py-1 font-semibold text-bg">Join</span></div>
        )}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-border pt-2 text-ink-muted">
          <span>{cfg.footer.copyright || `© ${new Date().getFullYear()} ${cfg.storeName || "Your store"}`}</span>
          <span className="flex gap-2">{cfg.footer.legalLinks.filter((l) => l.label).map((l, i) => <span key={i}>{l.label}</span>)}</span>
        </div>
        {socials.length > 0 && <p className="mt-1 text-ink-muted">{socials.map(([k]) => k).join(" · ")}</p>}
      </footer>
    </div>
  );
}
