import { useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ShoppingBag, X } from "@phosphor-icons/react";
import { Button, EmptyState, IconButton, spring } from "@looq-store/shared/ui";
import { useStore } from "../store/StoreProvider";
import { CartLineRow, CartTotals, FreeShippingBar } from "./CartParts";
import CheckoutBanner from "./CheckoutBanner";

const FOCUSABLE = 'a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])';

export default function CartDrawer() {
  const { cartOpen, closeCart, cart, source } = useStore();
  const reduced = useReducedMotion();
  const navigate = useNavigate();
  const panel = useRef(null);
  const prev = useRef(null);

  useEffect(() => {
    if (!cartOpen) return undefined;
    prev.current = document.activeElement;
    document.documentElement.style.overflow = "hidden";
    const t = setTimeout(() => panel.current?.querySelector("[data-autofocus]")?.focus(), 40);
    return () => {
      clearTimeout(t);
      document.documentElement.style.overflow = "";
      prev.current?.focus?.();
    };
  }, [cartOpen]);

  const onKeyDown = (e) => {
    if (e.key === "Escape") { e.stopPropagation(); closeCart(); return; }
    if (e.key !== "Tab") return;
    const nodes = [...panel.current.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  const go = (to) => { closeCart(); navigate(to); };

  return (
    <AnimatePresence>
      {cartOpen && (
        <div className="fixed inset-0 z-[9990]" onKeyDown={onKeyDown}>
          <motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.2 }} onClick={closeCart} aria-hidden="true" />
          <motion.aside
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label="Shopping cart"
            className="absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col bg-surface font-inter text-ink shadow-float"
            initial={reduced ? { opacity: 0 } : { x: "100%" }}
            animate={reduced ? { opacity: 1 } : { x: 0 }}
            exit={reduced ? { opacity: 0 } : { x: "100%" }}
            transition={reduced ? { duration: 0 } : { ...spring, stiffness: 320, damping: 34 }}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="flex items-center gap-2 text-title">Your cart {cart.itemCount > 0 && <span className="text-body font-normal text-ink-muted">({cart.itemCount})</span>}</h2>
              <IconButton icon={X} label="Close cart" onClick={closeCart} data-autofocus />
            </div>

            {cart.lines.length === 0 ? (
              <div className="flex flex-1 items-center justify-center">
                <EmptyState icon={ShoppingBag} title="Your cart is empty" description="Browse the collection and add something you like." actionLabel="Start shopping" onAction={() => go("/shop")} />
              </div>
            ) : (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto px-5">
                  <FreeShippingBar className="border-b border-border py-4" />
                  <ul className="divide-y divide-border">
                    <AnimatePresence initial={false}>
                      {cart.lines.map((l) => (
                        <motion.li key={l.variantId} layout={!reduced} initial={reduced ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                          <CartLineRow line={l} onNavigate={closeCart} compact />
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                </div>
                <div className="space-y-4 border-t border-border bg-surface px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4">
                  <CheckoutBanner compact />
                  <CartTotals />
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" size="lg" onClick={() => go("/cart")}>View cart</Button>
                    <Button size="lg" disabled={!source.checkoutEnabled} disabledReason={source.checkoutDisabledReason} onClick={() => go("/checkout")}>Checkout</Button>
                  </div>
                  <p className="text-center text-caption text-ink-muted">Taxes included where applicable. <Link to="/p/shipping" onClick={closeCart} className="underline">Shipping info</Link></p>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
