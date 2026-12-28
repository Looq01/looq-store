import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { Heart, Package, ShoppingBag, SignIn, SignOut, User, UserCircle, UserPlus } from "@phosphor-icons/react";
import { Popover } from "@looq-store/shared/ui";
import { useStore } from "../store/StoreProvider";
import { useAuth } from "../auth/AuthProvider";
import { useWishlist } from "../store/WishlistProvider";

const base =
  "relative inline-flex h-10 min-w-10 shrink-0 after:absolute after:-inset-0.5 after:content-[''] flex-col items-center justify-center gap-0.5 rounded-pill text-ink transition-colors hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-bg lg:h-auto lg:min-w-[64px] lg:rounded-tile lg:px-3 lg:py-1.5";

function Body({ Icon, label, badge = 0, weight }) {
  return (
    <>
      <span className="relative grid place-items-center">
        <Icon size={22} weight={weight} aria-hidden="true" />
        {badge > 0 && (
          <span aria-hidden="true" className="absolute -right-2 -top-1.5 grid min-w-[18px] place-items-center rounded-pill bg-accent px-1 font-inter text-xs font-semibold leading-[18px] text-accent-ink">
            {badge > 9 ? "9+" : badge}
          </span>
        )}
      </span>
      <span className="hidden text-xs font-medium leading-3 lg:block">{label}</span>
    </>
  );
}

const itemCls = "flex min-h-10 w-full items-center gap-2.5 rounded-tile px-3 text-left text-body text-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink";

/**
 * Profile entry (lg and up; phones use the menu). Logged out: Log in / Sign up popover. Logged in: account menu.
 * When the auth endpoints are unreachable it falls back to the plain "track your order" link, so there is never a dead button.
 * (Wishlist has exactly one entry point in the header: the heart icon next to the bag.)
 */
export function ProfileAction() {
  const { user, enabled, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const anchor = useRef(null);
  const { pathname, search } = useLocation();
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") { setOpen(false); anchor.current?.focus(); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!enabled && !loading) {
    return (
      <Link to="/track" aria-label="Track your order" title="Track your order" className={`${base} !hidden lg:!inline-flex`}>
        <Body Icon={Package} label="Orders" />
      </Link>
    );
  }
  const next = encodeURIComponent(pathname + search);
  const close = () => setOpen(false);
  return (
    <>
      <button ref={anchor} type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={user ? `Account menu for ${user.name || user.email}` : "Log in or sign up"} className={`${base} !hidden lg:!inline-flex`}>
        <Body Icon={user ? UserCircle : User} weight={user ? "fill" : undefined} label={user ? (user.name || "Account").split(" ")[0] : "Profile"} />
      </button>
      <Popover open={open} onClose={close} anchorRef={anchor} align="end" className="w-60 p-1.5" role="menu" aria-label="Account">
        {user ? (
          <>
            <div className="px-3 pb-2 pt-1.5"><p className="truncate text-label font-semibold text-ink">{user.name || "Your account"}</p><p className="truncate text-caption text-ink-muted">{user.email}</p></div>
            <Link role="menuitem" to="/account" onClick={close} className={itemCls}><UserCircle size={18} aria-hidden="true" /> Account</Link>
            <Link role="menuitem" to="/account#orders" onClick={close} className={itemCls}><Package size={18} aria-hidden="true" /> Orders</Link>
            <button role="menuitem" type="button" onClick={() => { close(); logout(); }} className={`${itemCls} border-t border-border`}><SignOut size={18} aria-hidden="true" /> Log out</button>
          </>
        ) : (
          <>
            <Link role="menuitem" to={`/login?next=${next}`} onClick={close} className={itemCls}><SignIn size={18} aria-hidden="true" /> Log in</Link>
            <Link role="menuitem" to={`/signup?next=${next}`} onClick={close} className={itemCls}><UserPlus size={18} aria-hidden="true" /> Create account</Link>
            <Link role="menuitem" to="/track" onClick={close} className={`${itemCls} border-t border-border`}><Package size={18} aria-hidden="true" /> Track an order</Link>
          </>
        )}
      </Popover>
    </>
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
