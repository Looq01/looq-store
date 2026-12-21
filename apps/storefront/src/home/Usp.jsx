import { ArrowsClockwise, Gift, Headset, ShieldCheck, Tag, Truck } from "@phosphor-icons/react";

const ICONS = { truck: Truck, return: ArrowsClockwise, shield: ShieldCheck, tag: Tag, headset: Headset, gift: Gift };

export default function Usp({ section }) {
  const items = (Array.isArray(section.props?.items) ? section.props.items : []).filter((i) => i && (i.title || i.text)).slice(0, 8);
  if (!items.length) return null;
  return (
    <ul className="grid grid-cols-2 gap-4 rounded-card border border-current/10 p-4 sm:gap-6 sm:p-6 lg:grid-cols-4">
      {items.map((it, i) => {
        const Icon = ICONS[it.icon] || Tag;
        return (
          <li key={i} className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-tile bg-tile text-ink" aria-hidden="true"><Icon size={22} /></span>
            <div className="min-w-0">
              <p className="text-label font-semibold">{it.title}</p>
              {it.text && <p className="text-caption opacity-75">{it.text}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
