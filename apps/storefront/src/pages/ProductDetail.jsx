import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretRight, Heart, ShoppingBag, Sparkle, Storefront, Truck } from "@phosphor-icons/react";
import { Button, EmptyState, Input } from "@looq-store/shared/ui";
import { percentOff } from "@looq-store/shared";
import { api } from "../lib/api";
import { useSWR } from "../lib/swr";
import { available } from "../lib/format";
import { findVariant, initialSelection } from "../lib/options";
import { useStore } from "../store/StoreProvider";
import { useWishlist } from "../store/WishlistProvider";
import usePageTitle, { setMetaDescription } from "../hooks/usePageTitle";
import useMediaQuery from "../hooks/useMediaQuery";
import Container from "../components/Container";
import ProductImages from "../components/ProductImages";
import ProductOptions from "../components/ProductOptions";
import MobileProductBar from "../components/MobileProductBar";
import Accordion from "../components/Accordion";
import ClampText from "../components/ClampText";
import ProductRail from "../components/ProductRail";
import SectionHeading from "../components/SectionHeading";
import CheckoutBanner from "../components/CheckoutBanner";
import ErrorState from "../components/ErrorState";
import AdSlot from "../ads/AdSlot";
import { openAssistant } from "../assistant/store";
import { useAssistantProduct } from "../assistant/page";
import GoesWith, { useGoesWith } from "../components/GoesWith";
import { formatCopy, oneLine } from "../lib/text";
import { categoryHref } from "../lib/filters";
import { ProductPageSkeleton } from "../components/Skeletons";

const HeartOutline = (p) => <Heart {...p} weight="regular" />;
const HeartFilled = (p) => <Heart {...p} weight="fill" />;

export default function ProductDetail() {
  const { handle } = useParams();
  const navigate = useNavigate();
  const { data: product, error, loading, refetch } = useSWR(`product:${handle}`, () => api.product(handle), { ttl: 20000 });
  let body;
  if (loading) body = <ProductPageSkeleton />;
  else if (error && !product) {
    body = error.status === 404 ? (
      <Container className="py-10">
        <EmptyState title="Product not found" description="It may have been removed or is no longer available." actionLabel="Browse the shop" onAction={() => navigate("/shop")} />
      </Container>
    ) : (
      <Container className="py-10"><ErrorState error={error} onRetry={refetch} /></Container>
    );
  } else if (!product) body = null;
  else body = <Detail key={product.id} product={product} />;
  return (
    <>
      <MobileProductBar />
      {body}
    </>
  );
}

/** Keeps a tall column in view: sticks below the header, or (when taller than the screen) scrolls until its bottom is visible and then sticks. */
function StickyColumn({ children, offset = 96, className = "" }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const apply = () => { el.style.top = `${Math.min(offset, window.innerHeight - el.offsetHeight - 24)}px`; };
    apply();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply) : null;
    ro?.observe(el);
    window.addEventListener("resize", apply);
    return () => { ro?.disconnect(); window.removeEventListener("resize", apply); };
  }, [offset]);
  return <div ref={ref} className={`lg:sticky lg:self-start ${className}`}>{children}</div>;
}

const dayFmt = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" });
const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return dayFmt.format(d); };

/** Client-side estimate only: no serviceability lookup exists, so this says so. */
function DeliveryCheck({ cod }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const submit = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pin)) { setError("Enter a valid 6-digit PIN code"); setResult(null); return; }
    setError("");
    setResult({ pin, from: addDays(3), to: addDays(5) });
  };
  return (
    <section aria-label="Delivery options" className="rounded-card border border-border p-4">
      <h2 className="flex items-center gap-2 text-label font-semibold uppercase tracking-[0.06em] text-ink"><Truck size={18} aria-hidden="true" /> Delivery options</h2>
      <form onSubmit={submit} noValidate className="mt-3 flex min-w-0 items-start gap-2">
        <Input
          aria-label="PIN code"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          placeholder="Enter PIN code"
          value={pin}
          onChange={(e) => { setPin(e.target.value.replace(/\D/g, "")); if (error) setError(""); }}
          error={error}
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant="secondary" size="lg" className="shrink-0">Check</Button>
      </form>
      <div role="status" aria-live="polite">
        {result && (
          <ul className="mt-3 space-y-1.5 text-body text-ink">
            <li><span className="font-semibold">Delivery by {result.from} – {result.to}</span> <span className="text-ink-muted">to {result.pin}</span></li>
            {cod && <li>Cash on delivery available</li>}
            <li className="text-caption text-ink-muted">This is an estimate. The final date is confirmed at checkout.</li>
          </ul>
        )}
      </div>
    </section>
  );
}

/** Seller block: name + blurb (More/Less). Falls back to the store name when the catalogue has no seller. */
function SoldBy({ product, fallbackName }) {
  const name = product.sellerName || fallbackName;
  const blurb = formatCopy(product.sellerDescription);
  return (
    <section aria-label="Seller" className="rounded-card border border-border p-4">
      <p className="flex items-center gap-2 text-label text-ink-muted"><Storefront size={18} aria-hidden="true" /> Sold by <span className="font-semibold text-ink">{name}</span></p>
      {blurb && <div className="mt-2 text-body text-ink-muted"><ClampText lines={3} className="whitespace-pre-line">{blurb}</ClampText></div>}
    </section>
  );
}

function Detail({ product }) {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const desktop = useMediaQuery("(min-width: 1024px)");
  const { source, addItem, cart, money, config, caps, canOrder } = useStore();
  const brandLinks = caps?.brandFilter !== false;
  const pairs = useGoesWith(product);
  const { has, toggle } = useWishlist();
  const [sel, setSel] = useState(() => initialSelection(product));
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [barVisible, setBarVisible] = useState(false);
  const ctaRef = useRef(null);

  usePageTitle(product.seoTitle || product.title);
  useAssistantProduct(product); // lets the shopping assistant answer about this product
  useEffect(() => {
    setMetaDescription(product.seoDescription || oneLine(product.shortDescription || product.description, 160));
  }, [product]);

  // keep the selection valid after a live update replaces `product`
  const variant = useMemo(() => findVariant(product, sel), [product, sel]);

  useEffect(() => {
    const el = ctaRef.current;
    if (!el || !("IntersectionObserver" in window)) return undefined;
    // the huge bottom margin means "not intersecting" = scrolled past; without it a jump from past the button back to the top goes unseen
    const io = new IntersectionObserver(([e]) => setBarVisible(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0, rootMargin: "0px 0px 100000px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const inCart = cart.lines.find((l) => l.variantId === variant?.id)?.qty || 0;
  const stock = variant ? variant.stock : 0;
  const soldOut = !variant || !available(variant);
  const lowStock = variant && stock !== null && stock !== undefined && stock > 0 && stock <= 5;
  const off = variant ? percentOff(variant.price, variant.compareAtPrice) : 0;
  const currency = product.currency;
  const inr = (currency || source.currency) === "INR"; // MRP, "inclusive of all taxes" and PIN codes are India-only
  const wished = has(product.id);
  const attrs = Object.entries(product.attributes || {}).filter(([, v]) => v);
  const cod = (source.paymentMethods || []).includes("cod");
  const names = product.categoryPath?.length ? product.categoryPath : product.category ? [product.category] : [];
  const parts = (product.categoryHandle || "").split("/").filter(Boolean);
  const crumbs = [
    ...names.map((name, i) => {
      const handle = parts.length === names.length ? parts.slice(0, i + 1).join("/") : i === names.length - 1 ? product.categoryHandle : "";
      return handle ? { to: categoryHref(handle), label: name } : null;
    }).filter(Boolean),
    brandLinks && product.brand && { to: `/shop?brand=${encodeURIComponent(product.brand)}`, label: product.brand },
  ].filter(Boolean);
  const adCtx = { category: product.categoryHandle };
  const specs = [
    ["Brand", product.brand], ["Type", product.productType], ["Gender", product.gender], ["Material", product.material], ["Care", product.care],
    ["Country of origin", product.originCountry], ...attrs.filter(([k]) => !/^(brand|material|care|country of origin)$/i.test(k)), ["SKU", variant?.sku],
  ].filter(([, v]) => v);
  const about = formatCopy(product.description);
  const blurb = formatCopy(product.shortDescription || product.subtitle);

  const inBag = inCart > 0;
  const addLabel = soldOut ? "Sold out" : inBag ? "Go to bag" : "Add to bag";
  const add = async (e) => {
    if (inBag) { navigate("/cart"); return; }
    if (!variant || soldOut || busy) return;
    const r = e?.currentTarget?.getBoundingClientRect?.();
    setBusy(true);
    const done = await addItem(product, variant, 1, { from: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null });
    setBusy(false);
    if (done) setOk(true);
  };
  const buyNow = async () => {
    if (!variant || soldOut || busy) return;
    if (!inBag) {
      setBusy(true);
      const done = await addItem(product, variant, 1, { silent: true });
      setBusy(false);
      if (!done) return;
    }
    navigate("/checkout");
  };

  const ctaReason = soldOut ? "This option is sold out" : undefined;
  const checkoutBlocked = !canOrder;

  return (
    <>
      {/* phones: full-bleed swipeable gallery above the content */}
      {!desktop && <motion.div initial={reduced ? false : { opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
        <ProductImages part="mobile" images={product.images} title={product.title} focusImage={variant?.image} />
      </motion.div>}
      {!desktop && <Container className="pt-4"><AdSlot placement="product.belowGallery" context={adCtx} /></Container>}

      <Container className="pb-6 pt-4 lg:pb-10 lg:pt-5">
        <nav aria-label="Breadcrumb" className="mb-5 hidden text-caption text-ink-muted lg:block">
          <ol className="flex flex-wrap items-center gap-1">
            <li><Link to="/" className="hover:text-ink">Home</Link></li>
            {crumbs.map((c) => (
              <li key={c.to} className="flex items-center gap-1"><CaretRight size={10} aria-hidden="true" /><Link to={c.to} className="hover:text-ink">{c.label}</Link></li>
            ))}
            <li className="flex min-w-0 items-center gap-1"><CaretRight size={10} aria-hidden="true" /><span className="truncate text-ink" aria-current="page">{product.title}</span></li>
          </ol>
        </nav>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-10 xl:gap-14">
          {desktop && (
            <div className="min-w-0">
              <motion.div initial={reduced ? false : { opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
                <ProductImages part="desktop" images={product.images} title={product.title} focusImage={variant?.image} />
              </motion.div>
              <AdSlot placement="product.belowGallery" context={adCtx} className="mt-6" />
            </div>
          )}

          <StickyColumn className="min-w-0">
            {product.brand && (brandLinks ? (
              <Link to={`/shop?brand=${encodeURIComponent(product.brand)}`} className="ls-tap inline-block rounded-[4px] text-[13px] font-semibold uppercase tracking-[0.1em] text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
                {product.brand}
              </Link>
            ) : <p className="text-[13px] font-semibold uppercase tracking-[0.1em] text-ink-muted">{product.brand}</p>)}
            <h1 className="mt-1 text-[22px] font-semibold leading-7 tracking-[-0.01em] text-ink sm:text-[26px] sm:leading-8 lg:text-[28px] lg:leading-9">{product.title}</h1>
            {blurb && <p className="mt-2 whitespace-pre-line text-body text-ink-muted">{blurb}</p>}

            <div className="mt-3 border-b border-border pb-4">
              {variant ? (
                <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <span className="text-[24px] font-bold leading-8 text-ink">{money(variant.price, currency)}</span>
                  {off > 0 && <span className="text-[16px] text-ink-muted line-through">{inr && "MRP "}{money(variant.compareAtPrice, currency)}</span>}
                  {off > 0 && <span className="text-[16px] font-semibold text-accent">({off}% OFF)</span>}
                </p>
              ) : <p className="text-body text-ink-muted">Unavailable</p>}
              {inr && <p className="mt-1 text-caption font-medium text-success">inclusive of all taxes</p>}
            </div>

            <div className="mt-5 space-y-5">
              <ProductOptions product={product} sel={sel} onSelect={setSel} />

              <div aria-live="polite" className="min-h-5">
                {soldOut ? <p className="text-label font-semibold text-danger">Out of stock</p>
                  : lowStock ? <p className="text-label font-semibold text-warning">Only {stock} left</p>
                  : null}
              </div>

              <div ref={ctaRef} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Button size="lg" fullWidth icon={ShoppingBag} loading={busy} success={ok} onSuccessDone={() => setOk(false)} disabled={soldOut} disabledReason={ctaReason} onClick={add} className="uppercase tracking-[0.04em] max-sm:px-2 max-sm:tracking-normal">
                    {addLabel}
                  </Button>
                  <Button size="lg" fullWidth variant="secondary" icon={wished ? HeartFilled : HeartOutline} aria-pressed={wished} onClick={() => toggle(product.id)} className="uppercase tracking-[0.04em] max-sm:px-2 max-sm:tracking-normal">
                    Wishlist
                  </Button>
                </div>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={buyNow}
                    disabled={soldOut || busy || checkoutBlocked}
                    title={checkoutBlocked ? source.checkoutDisabledReason : ctaReason}
                    className="min-h-11 min-w-11 rounded-[4px] px-3 text-label font-semibold text-ink underline underline-offset-4 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 disabled:no-underline"
                  >
                    Buy now
                  </button>
                </div>
                <div className="text-center">
                  <button type="button" onClick={() => openAssistant("Is this a good buy? Tell me about fit, quality and what goes with it.")} className="inline-flex min-h-11 items-center gap-1.5 rounded-pill border border-border px-4 py-1.5 text-label font-semibold text-ink hover:border-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
                    <Sparkle size={14} weight="fill" aria-hidden="true" /> Ask AI about this product
                  </button>
                </div>
                <CheckoutBanner compact />
              </div>

              {inr && <DeliveryCheck cod={cod} />}

              <SoldBy product={product} fallbackName={config.storeName} />
            </div>

            {desktop && <GoesWith items={pairs.items} loading={pairs.loading} className="mt-6" />}

            <div className="mt-6 border-t border-border">
              {about && (
                <Accordion title="About this product" defaultOpen>
                  <ClampText lines={6} className="whitespace-pre-line">{about}</ClampText>
                </Accordion>
              )}
              {specs.length > 0 && (
                <Accordion title="Specifications" defaultOpen>
                  <table className="w-full border-collapse text-left">
                    <caption className="sr-only">Specifications</caption>
                    <tbody>
                      {specs.map(([k, v]) => (
                        <tr key={k} className="border-b border-border last:border-0 align-top">
                          <th scope="row" className="w-2/5 py-2 pr-4 font-medium text-ink">{k}</th>
                          <td className="break-words py-2 text-ink-muted">{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Accordion>
              )}
              <Accordion title="Returns &amp; exchange">
                <p>{!config.pages?.returns && "Unused items can be returned or exchanged within 7 days of delivery. "}See our <Link to="/p/returns" className="font-medium text-ink underline underline-offset-2">returns policy</Link> for the details.</p>
                <p className="mt-2">
                  {source.freeShippingOver > 0 ? `Free shipping on orders over ${money(source.freeShippingOver)}; otherwise a flat ${money(source.shippingFlat)}.` : `Flat shipping of ${money(source.shippingFlat)}.`} Express delivery is available at checkout.
                </p>
              </Accordion>
            </div>
            {!desktop && <GoesWith items={pairs.items} loading={pairs.loading} className="mt-6" />}
            {desktop && <AdSlot placement="product.sidebar" context={adCtx} className="mt-6" />}
          </StickyColumn>
        </div>
      </Container>

      {product.brand && brandLinks && <MoreFromBrand product={product} />}
      <Similar product={product} exclude={pairs.items} />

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
              <Button icon={ShoppingBag} loading={busy} success={ok} onSuccessDone={() => setOk(false)} disabled={soldOut} onClick={add} className="shrink-0 px-6">
                {addLabel}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function MoreFromBrand({ product }) {
  const { data, loading } = useSWR(`products:brand:${product.brand}`, () => api.products({ brand: product.brand, limit: 13 }), { ttl: 60000 });
  const items = (data?.items || []).filter((p) => p.id !== product.id).slice(0, 12);
  if (!loading && items.length === 0) return null;
  return (
    <section aria-label={`More from ${product.brand}`} className="ls-cv pt-8 sm:pt-12">
      <Container>
        <SectionHeading title={`More from ${product.brand}`} to={`/shop?brand=${encodeURIComponent(product.brand)}`} />
        <ProductRail products={items} loading={loading} label={`More from ${product.brand}`} />
      </Container>
    </section>
  );
}

/** Related products from the API (same leaf category, then parent); falls back to a plain category query. */
function Similar({ product, exclude = [] }) {
  const { data, loading } = useSWR(`products:related:${product.id}`, async () => {
    try { return await api.related(product.id, 13); } catch { return api.products({ category: product.categoryHandle || undefined, limit: 13 }); }
  }, { ttl: 60000 });
  const skip = new Set(exclude.map((p) => p.id));
  const items = (data?.items || []).filter((p) => p.id !== product.id && !skip.has(p.id)).slice(0, 12);
  if (!loading && items.length === 0) return null;
  return (
    <section aria-label="Similar products" className="ls-cv pt-8 sm:pt-12">
      <Container>
        <SectionHeading title="Similar products" to={product.categoryHandle ? categoryHref(product.categoryHandle) : "/shop"} />
        <ProductRail products={items} loading={loading} label="Similar products" />
      </Container>
    </section>
  );
}
