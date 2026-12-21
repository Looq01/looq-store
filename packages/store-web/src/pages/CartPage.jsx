import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ShoppingBag } from "@phosphor-icons/react";
import { Button, EmptyState } from "@looq-store/core/ui";
import { useStore } from "../store/StoreProvider";
import usePageTitle from "../hooks/usePageTitle";
import Container from "../components/Container";
import { CartLineRow, CartTotals, FreeShippingBar } from "../components/CartParts";
import CheckoutBanner from "../components/CheckoutBanner";
import AdSlot from "../ads/AdSlot";

export default function CartPage() {
  usePageTitle("Your cart");
  const { cart, cartLoaded, source } = useStore();
  const navigate = useNavigate();
  const reduced = useReducedMotion();

  if (cartLoaded && cart.lines.length === 0) {
    return (
      <Container size="narrow" className="py-16">
        <EmptyState icon={ShoppingBag} title="Your cart is empty" description="Looks like you haven't added anything yet." actionLabel="Continue shopping" onAction={() => navigate("/shop")} />
      </Container>
    );
  }

  return (
    <Container size="narrow" className="py-6 sm:py-10">
      <h1 className="text-[28px] font-extrabold leading-9 tracking-[-0.02em] sm:text-[36px]">
        Your cart <span className="text-[18px] font-normal text-ink-muted">({cart.itemCount} {cart.itemCount === 1 ? "item" : "items"})</span>
      </h1>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px] lg:gap-12">
        <div>
          <FreeShippingBar className="mb-2 rounded-card border border-border p-4" />
          <ul className="divide-y divide-border border-b border-border">
            <AnimatePresence initial={false}>
              {cart.lines.map((l) => (
                <motion.li key={l.variantId} layout={!reduced} initial={reduced ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                  <CartLineRow line={l} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <AdSlot placement="cart.bottom" className="mt-6" />
          <Link to="/shop" className="mt-5 inline-block text-label font-semibold text-ink underline underline-offset-4 hover:text-accent">← Continue shopping</Link>
        </div>
        <aside aria-label="Order summary" className="h-fit space-y-4 rounded-card border border-border bg-surface p-5 lg:sticky lg:top-24">
          <h2 className="text-title">Order summary</h2>
          <CartTotals />
          <CheckoutBanner compact />
          <Button size="lg" fullWidth disabled={!source.checkoutEnabled || cart.lines.some((l) => !l.available)} disabledReason={!source.checkoutEnabled ? source.checkoutDisabledReason : "Remove unavailable items to continue"} onClick={() => navigate("/checkout")}>
            Proceed to checkout
          </Button>
          <p className="text-center text-caption text-ink-muted">Shipping and taxes are shown at checkout.</p>
        </aside>
      </div>
    </Container>
  );
}
