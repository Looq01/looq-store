import { motion, useReducedMotion } from "motion/react";
import { Heart } from "@phosphor-icons/react";
import { useWishlist } from "../store/WishlistProvider";

/** Heart toggle with a small pop. `overlay` = round white button for image corners. */
export default function WishlistHeart({ product, overlay = false, size = 20, className = "", label }) {
  const { has, toggle } = useWishlist();
  const reduced = useReducedMotion();
  const on = has(product.id);
  const text = label || (on ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={text}
      title={on ? "Remove from wishlist" : "Save to wishlist"}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(product.id); }}
      className={`inline-grid shrink-0 place-items-center rounded-pill transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1
        ${overlay ? "h-9 w-9 after:absolute after:-inset-1 after:content-[''] bg-surface/90 shadow-float backdrop-blur hover:bg-surface" : "h-10 w-10 hover:bg-tile"} ${className}`}
    >
      <motion.span
        initial={false}
        animate={reduced ? { scale: 1 } : on ? { scale: [1, 1.4, 0.95, 1] } : { scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className={`inline-grid ${on ? "text-accent" : "text-ink"}`}
        aria-hidden="true"
      >
        <Heart size={size} weight={on ? "fill" : "regular"} />
      </motion.span>
    </button>
  );
}
