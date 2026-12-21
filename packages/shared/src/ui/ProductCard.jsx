import { motion, useReducedMotion } from "motion/react";
import { spring, press } from "./tokens";
import Truncate from "./Truncate";
import PromoEffect from "./PromoEffect";
import Img from "./Img";

const num = (v) => {
  const n = Number(String(v ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * Affiliate product card, retail pattern (Zara/Myntra): fixed 3:4 photo, then
 * BRAND (caps) · title (1 line, muted) · price row (price, strike, % off in accent).
 * Promo effects frame the photo only, so text never touches an effect border.
 * Renders an outbound link (<a>) when `href` is given.
 */
export default function ProductCard({ image, thumb, brand, title, price, oldPrice, reason, href, onClick, layoutId, badge, effect, effectColor, className = "" }) {
  const reduced = useReducedMotion();
  const Tag = href ? motion.a : motion.button;
  const extra = href ? { href, target: "_blank", rel: "noopener noreferrer sponsored" } : { type: "button" };
  const now = num(price);
  const was = num(oldPrice);
  const off = was > now && now > 0 ? Math.round(((was - now) / was) * 100) : 0;

  return (
    <Tag
      {...extra}
      onClick={onClick}
      layoutId={layoutId}
      whileTap={reduced ? undefined : press}
      transition={spring}
      className={`group block w-full min-w-0 text-left font-inter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-bg ${className}`}
    >
      <PromoEffect effect={effect} color={effectColor} radius="rounded-tile">
        <div className="relative aspect-[3/4] w-full overflow-hidden rounded-tile bg-tile">
          <Img src={image} thumb={thumb} alt={title || "Product"} ratio={null} imgClassName="transition-[opacity,transform] duration-500 ease-ls-out group-hover:scale-[1.03]" />
          {badge && (
            <span className="absolute bottom-2 left-2 rounded-[4px] bg-surface/90 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-muted backdrop-blur">
              {badge}
            </span>
          )}
        </div>
      </PromoEffect>
      <div className="mt-2.5 min-w-0">
        {brand && <Truncate className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink">{brand}</Truncate>}
        <Truncate className="mt-0.5 text-[13px] leading-[18px] text-ink-muted">{title}</Truncate>
        {price && (
          <p className="mt-1 flex min-w-0 items-baseline gap-1.5 text-[14px] leading-[18px]">
            <span className="shrink-0 font-semibold text-ink">{price}</span>
            {oldPrice && <span className="shrink-0 text-[12px] text-ink-muted line-through">{oldPrice}</span>}
            {off > 0 && <span className="truncate text-[12px] font-semibold text-accent">{off}% OFF</span>}
          </p>
        )}
        {reason && <Truncate className="mt-1 text-[12px] text-ink-muted">{reason}</Truncate>}
      </div>
    </Tag>
  );
}
