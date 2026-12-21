import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretRight, ShoppingBag, Lightning } from "@phosphor-icons/react";
import { Button, EmptyState, toast } from "@looq-store/core/ui";
import { percentOff } from "@looq-store/core";
import { api } from "../lib/api";
import { useSWR } from "../lib/swr";
import { available } from "../lib/format";
import { useStore } from "../store/StoreProvider";
import usePageTitle, { setMetaDescription } from "../hooks/usePageTitle";
import Container from "../components/Container";
import Gallery from "../components/Gallery";
import PriceTag from "../components/PriceTag";
import QtyStepper from "../components/QtyStepper";
import Accordion from "../components/Accordion";
import ProductRail from "../components/ProductRail";
import SectionHeading from "../components/SectionHeading";
import CheckoutBanner from "../components/CheckoutBanner";
import ErrorState from "../components/ErrorState";
import { ProductPageSkeleton } from "../components/Skeletons";

const hasOptions = (p) => p.options?.length > 0 && p.variants.some((v) => Object.keys(v.options || {}).length > 0);

function initialSelection(p) {
  const v = p.variants.find(available) || p.variants[0];
  if (!v) return {};
  return hasOptions(p) ? { ...v.options } : { __variant: v.id };
}

function findVariant(p, sel) {
  if (!hasOptions(p)) return p.variants.find((v) => v.id === sel.__variant) || p.variants[0];
  return p.variants.find((v) => p.options.every((o) => v.options[o.name] === sel[o.name]));
}

function Options({ product, sel, setSel }) {
  if (!hasOptions(product)) {
    if (product.variants.length <= 1) return null;
    return (
      <fieldset className="min-w-0">
        <legend className="mb-2 text-label font-semibold text-ink">Option</legend>
        <div className="flex flex-wrap gap-2">
          {product.variants.map((v) => <OptionChip key={v.id} label={v.label} selected={sel.__variant === v.id} disabled={!available(v)} onClick={() => setSel({ __variant: v.id })} />)}
        </div>
      </fieldset>
    );
  }
  const ok = (name, value) =>
    product.variants.some((v) => available(v) && v.options[name] === value && product.options.every((o) => o.name === name || v.options[o.name] === sel[o.name]));
  return (
    <div className="space-y-5">
      {product.options.map((o) => (
        <fieldset key={o.name} className="min-w-0">
          <legend className="mb-2 text-label text-ink"><span className="font-semibold">{o.name}:</span> <span className="text-ink-muted">{sel[o.name]}</span></legend>
          <div className="flex flex-wrap gap-2">
            {o.values.map((val) => <OptionChip key={val} label={val} selected={sel[o.name] === val} disabled={!ok(o.name, val)} onClick={() => setSel({ ...sel, [o.name]: val })} />)}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

function OptionChip({ label, selected, disabled, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      onClick={onClick}
      className={`relative inline-flex h-11 min-w-[3rem] items-center justify-center overflow-hidden rounded-tile border px-4 text-label font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2
        ${selected ? "border-ink bg-ink text-bg" : "border-border bg-surface text-ink hover:border-ink"}
        ${disabled ? "cursor-not-allowed border-dashed text-ink-muted opacity-50 hover:border-border" : ""}`}
    >
      {label}
      {disabled && <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top_right,transparent_calc(50%-0.5px),currentColor_calc(50%-0.5px),currentColor_calc(50%+0.5px),transparent_calc(50%+0.5px))] opacity-40" />}
      {disabled && <span className="sr-only"> (unavailable)</span>}
    </button>
  );
}

export default function ProductDetail() {
  const { handle } = useParams();
  const navigate = useNavigate();
  const { data: product, error, loading, refetch } = useSWR(`product:${handle}`, () => api.product(handle), { ttl: 20000 });
  if (loading) return <ProductPageSkeleton />;
  if (error && !product) {
    if (error.status === 404) {
      return (
        <Container className="py-10">
          <EmptyState title="Product not found" description="It may have been removed or is no longer available." actionLabel="Browse the shop" onAction={() => navigate("/shop")} />
        </Container>
      );
    }
    return <Container className="py-10"><ErrorState error={error} onRetry={refetch} /></Container>;
  }
  if (!product) return null;
  return <Detail key={product.id} product={product} />;
}

function Detail({ product }) {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { source, addItem, cart, money } = useStore();
  const [sel, setSel] = useState(() => initialSelection(product));
  const [qty, setQty] = useState(1);
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [barVisible, setBarVisible] = useState(false);
  const ctaRef = useRef(null);

  usePageTitle(product.seoTitle || product.title);
  useEffect(() => {
    setMetaDescription(product.seoDescription || (product.description || "").replace(/\s+/g, " ").slice(0, 160));
  }, [product]);

  // keep the selection valid after a live update replaces `product`
  const variant = useMemo(() => findVariant(product, sel), [product, sel]);
  useEffect(() => { setQty(1); }, [variant?.id]);

  useEffect(() => {
    const el = ctaRef.current;
    if (!el || !("IntersectionObserver" in window)) return undefined;
    const io = new IntersectionObserver(([e]) => setBarVisible(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const inCart = cart.lines.find((l) => l.variantId === variant?.id)?.qty || 0;
  const stock = variant ? variant.stock : 0;
  const soldOut = !variant || !available(variant);
  const maxQty = variant && stock !== null && stock !== undefined ? Math.max(0, stock - inCart) : 99;
  const lowStock = variant && stock !== null && stock !== undefined && stock > 0 && stock <= 5;
  const off = variant ? percentOff(variant.price, variant.compareAtPrice) : 0;
  const currency = product.currency;
  const crumbs = [{ to: "/shop", label: "Shop" }, product.category && { to: `/c/${encodeURIComponent(product.category)}`, label: product.category }].filter(Boolean);
  const attrs = Object.entries(product.attributes || {}).filter(([, v]) => v);

  const add = async (e, { buyNow = false } = {}) => {
    if (!variant || soldOut || busy) return false;
    if (maxQty < qty) { toast.error(maxQty === 0 ? "You already have the maximum available in your cart." : `Only ${maxQty} more available.`); return false; }
    const r = e?.currentTarget?.getBoundingClientRect?.();
    setBusy(true);
    const done = await addItem(product, variant, qty, { silent: buyNow, from: !buyNow && r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null });
    setBusy(false);
    if (done) {
      if (buyNow) navigate("/checkout");
      else setOk(true);
    }
    return done;
  };

  const ctaDisabledReason = soldOut ? "This variant is sold out" : undefined;

  return (
    <>
      <Container className="pb-6 pt-4 sm:pt-6 lg:pb-10">
        <nav aria-label="Breadcrumb" className="mb-4 hidden text-caption text-ink-muted sm:block">
          <ol className="flex flex-wrap items-center gap-1">
            <li><Link to="/" className="hover:text-ink">Home</Link></li>
            {crumbs.map((c) => (
              <li key={c.to} className="flex items-center gap-1"><CaretRight size={10} aria-hidden="true" /><Link to={c.to} className="hover:text-ink">{c.label}</Link></li>
            ))}
            <li className="flex min-w-0 items-center gap-1"><CaretRight size={10} aria-hidden="true" /><span className="truncate text-ink" aria-current="page">{product.title}</span></li>
          </ol>
        </nav>

        <div className="grid gap-7 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <Gallery images={product.images} title={product.title} focusImage={variant?.image} />
          </div>

          <div className="min-w-0">
            {product.brand && <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-muted">{product.brand}</p>}
            <h1 className="mt-1 text-[26px] font-extrabold leading-8 tracking-[-0.02em] text-ink sm:text-[32px] sm:leading-10">{product.title}</h1>
            <div className="mt-3">
              {variant ? <PriceTag price={variant.price} compareAt={variant.compareAtPrice} currency={currency} size="lg" /> : <p className="text-body text-ink-muted">Unavailable</p>}
              <p className="mt-1 text-caption text-ink-muted">{off > 0 && variant ? `You save ${money(variant.compareAtPrice - variant.price, currency)}. ` : ""}Inclusive of all taxes</p>
            </div>

            <div className="mt-6 space-y-6">
              <Options product={product} sel={sel} setSel={setSel} />

              <div aria-live="polite" className="min-h-5">
                {soldOut ? <p className="text-label font-semibold text-danger">Out of stock</p>
                  : lowStock ? <p className="text-label font-semibold text-warning">Only {stock} left</p>
                  : variant ? <p className="text-label font-medium text-success">In stock</p> : null}
              </div>

              <div ref={ctaRef} className="space-y-3">
                <div className="flex items-center gap-4">
                  <QtyStepper value={qty} onChange={setQty} min={1} max={Math.max(1, maxQty)} disabled={soldOut || maxQty === 0} />
                  {inCart > 0 && <p className="text-caption text-ink-muted">{inCart} in your cart</p>}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button size="lg" fullWidth icon={ShoppingBag} loading={busy} success={ok} onSuccessDone={() => setOk(false)} disabled={soldOut || maxQty === 0} disabledReason={ctaDisabledReason} onClick={add}>
                    {soldOut ? "Sold out" : "Add to cart"}
                  </Button>
                  <Button size="lg" fullWidth variant="accent" icon={Lightning} disabled={soldOut || maxQty === 0 || !source.checkoutEnabled} disabledReason={ctaDisabledReason || (!source.checkoutEnabled ? source.checkoutDisabledReason : undefined)} onClick={(e) => add(e, { buyNow: true })}>
                    Buy now
                  </Button>
                </div>
                <CheckoutBanner compact />
              </div>
            </div>

            <div className="mt-8 border-t border-border">
              {product.description && <Accordion title="Description" defaultOpen><p className="whitespace-pre-line">{product.description}</p></Accordion>}
              {(product.material || product.care || product.brand || attrs.length > 0 || variant?.sku) && (
                <Accordion title="Details">
                  <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
                    {product.brand && <><dt className="font-medium text-ink">Brand</dt><dd>{product.brand}</dd></>}
                    {product.material && <><dt className="font-medium text-ink">Material</dt><dd>{product.material}</dd></>}
                    {product.care && <><dt className="font-medium text-ink">Care</dt><dd>{product.care}</dd></>}
                    {attrs.map(([k, v]) => <Fragment key={k}><dt className="font-medium text-ink">{k}</dt><dd>{v}</dd></Fragment>)}
                    {variant?.sku && <><dt className="font-medium text-ink">SKU</dt><dd>{variant.sku}</dd></>}
                  </dl>
                </Accordion>
              )}
              <Accordion title="Shipping &amp; returns">
                <p>
                  {source.freeShippingOver > 0 ? `Free shipping on orders over ${money(source.freeShippingOver)}; otherwise a flat ${money(source.shippingFlat)}.` : `Flat shipping of ${money(source.shippingFlat)}.`} Express delivery is available at checkout.
                </p>
                <p className="mt-2">Not the right fit? See our <Link to="/p/returns" className="font-medium text-ink underline underline-offset-2">returns policy</Link>.</p>
              </Accordion>
            </div>
          </div>
        </div>
      </Container>

      <Related product={product} />

      {barVisible && <div className="h-20 lg:hidden" aria-hidden="true" />}
      <AnimatePresence>
        {barVisible && (
          <motion.div
            className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden"
            initial={reduced ? false : { y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: reduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="mx-auto flex max-w-xl items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-caption text-ink-muted">{product.title}</p>
                {variant && <p className="text-body font-semibold text-ink">{money(variant.price, currency)}</p>}
              </div>
              <Button icon={ShoppingBag} loading={busy} success={ok} onSuccessDone={() => setOk(false)} disabled={soldOut || maxQty === 0} onClick={add} className="shrink-0 px-6">
                {soldOut ? "Sold out" : "Add to cart"}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Related({ product }) {
  const { data, loading } = useSWR(`products:related:${product.category}`, () => api.products({ category: product.category || undefined, limit: 9 }), { ttl: 60000 });
  const items = (data?.items || []).filter((p) => p.id !== product.id).slice(0, 8);
  if (!loading && items.length === 0) return null;
  return (
    <section aria-label="You may also like" className="pt-6 sm:pt-10">
      <Container>
        <SectionHeading title="You may also like" to={product.category ? `/c/${encodeURIComponent(product.category)}` : "/shop"} />
        <ProductRail products={items} loading={loading} />
      </Container>
    </section>
  );
}
