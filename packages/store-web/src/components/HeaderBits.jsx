import { useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { Heart, ShoppingBag, User } from "@phosphor-icons/react";
import { useStore } from "../store/StoreProvider";
import { useWishlist } from "../store/WishlistProvider";

const base =
  "relative inline-flex h-10 min-w-10 shrink-0 flex-col items-center justify-center gap-0.5 rounded-pill text-ink transition-colors hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-bg lg:h-auto lg:min-w-[64px] lg:rounded-tile lg:px-3 lg:py-1.5";

function Body({ Icon, label, badge = 0, weight }) {
  return (
    <>
      <span className="relative grid place-items-center">
        <Icon size={22} weight={weight} aria-hidden="true" />
        {badge > 0 && (
          <span aria-hidden="true" className="absolute -right-2 -top-1.5 grid min-w-[18px] place-items-center rounded-pill bg-accent px-1 font-inter text-[10px] font-semibold leading-[18px] text-accent-ink">
            {badge > 9 ? "9+" : badge}
          </span>
        )}
      </span>
      <span className="hidden text-[11px] font-medium leading-3 lg:block">{label}</span>
    </>
  );
}

/** Icon on small screens; icon + small label underneath from lg up. */
export function ProfileAction() {
  return (
    <Link to="/track" aria-label="Profile: track your order" title="Track your order" className={`${base} !hidden lg:!inline-flex`}>
      <Body Icon={User} label="Profile" />
    </Link>
  );
}

export function WishlistAction() {
  const { count } = useWishlist();
  return (
    <Link to="/wishlist" aria-label={`Wishlist${count ? `, ${count} ${count === 1 ? "item" : "items"}` : ""}`} className={base}>
      <Body Icon={Heart} label="Wishlist" badge={count} />
    </Link>
  );
}

export function BagAction() {
  const { cart, openCart, bump } = useStore();
  const reduced = useReducedMotion();
  const ctl = useAnimationControls();
  useEffect(() => {
    if (!bump || reduced) return;
    ctl.start({ scale: [1, 1.25, 0.94, 1], transition: { duration: 0.5 } });
  }, [bump, reduced, ctl]);
  const n = cart.itemCount;
  return (
    <motion.span animate={ctl} data-cart-target className="inline-grid">
      <button type="button" onClick={openCart} aria-label={`Bag, ${n} ${n === 1 ? "item" : "items"}`} className={base}>
        <Body Icon={ShoppingBag} label="Bag" badge={n} />
      </button>
    </motion.span>
  );
}
