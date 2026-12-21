import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { Plus, Check } from "@phosphor-icons/react";
import { Img, Truncate, press, spring } from "@looq-store/core/ui";
import { percentOff } from "@looq-store/core";
import { useStore } from "../store/StoreProvider";
import { available } from "../lib/format";

/**
 * Store product card: 3:4 photo with hover zoom + second-image crossfade, quick add for single-variant products.
 * `index` staggers the entrance.
 */
export default function ProductCard({ product, index = 0, priority = false }) {
  const reduced = useReducedMotion();
  const { money, addItem, source } = useStore();
  const photoRef = useRef(null);
  const [added, setAdded] = useState(false);
  const soldOut = product.stock === 0 || !product.variants.some(available);
  const off = percentOff(product.price, product.compareAtPrice);
  const quick = product.variants.length === 1 && !soldOut && source.checkoutEnabled;
  const second = product.images?.[1];
  const varies = product.variants.some((v) => v.price !== product.price);

  const quickAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const r = photoRef.current?.getBoundingClientRect();
    const ok = await addItem(product, product.variants[0], 1, { from: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null });
    if (ok) {
      setAdded(true);
      setTimeout(() => setAdded(false), 1400);
    }
  };

  return (
    <motion.div
      className="group relative min-w-0 font-inter"
      initial={reduced ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -40px 0px" }}
      transition={{ duration: 0.4, delay: Math.min(index % 12, 8) * 0.04, ease: [0.22, 1, 0.36, 1] }}
    >
      <Link
        to={`/product/${encodeURIComponent(product.handle)}`}
        className="block rounded-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
      >
        <motion.div whileTap={reduced ? undefined : press} transition={spring}>
          <div ref={photoRef} className="relative aspect-[3/4] w-full overflow-hidden rounded-tile bg-tile">
            <Img
              src={product.images?.[0]}
              alt={product.title}
              ratio={null}
              priority={priority}
              imgClassName={`transition-[opacity,transform] duration-500 ease-ls-out ${second ? "group-hover:opacity-0" : "group-hover:scale-[1.04]"} ${soldOut ? "opacity-70" : ""}`}
            />
            {second && (
              <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 ease-ls-out group-hover:opacity-100">
                <Img src={second} alt="" ratio={null} imgClassName="transition-transform duration-500 ease-ls-out group-hover:scale-[1.03]" />
              </div>
            )}
            <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
              {soldOut && <span className="rounded-pill bg-ink px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-bg">Sold out</span>}
              {!soldOut && off > 0 && <span className="rounded-pill bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-accent-ink">{off}% off</span>}
            </div>
          </div>
          <div className="mt-2.5 min-w-0">
            {product.brand && <Truncate className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink">{product.brand}</Truncate>}
            <Truncate className="mt-0.5 text-[13px] leading-[18px] text-ink-muted">{product.title}</Truncate>
            <p className="mt-1 flex min-w-0 items-baseline gap-1.5 text-[14px] leading-[18px]">
              <span className="shrink-0 font-semibold text-ink">{varies && "From "}{money(product.price, product.currency)}</span>
              {off > 0 && <span className="shrink-0 text-[12px] text-ink-muted line-through">{money(product.compareAtPrice, product.currency)}</span>}
            </p>
          </div>
        </motion.div>
      </Link>
      {quick && (
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[3/4]">
          <motion.button
            type="button"
            onClick={quickAdd}
            whileTap={reduced ? undefined : { scale: 0.88 }}
            aria-label={`Add ${product.title} to cart`}
            className="pointer-events-auto absolute bottom-2 right-2 grid h-9 w-9 place-items-center rounded-pill bg-surface text-ink shadow-float transition-opacity duration-200 hover:bg-ink hover:text-bg focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
          >
            {added ? <Check size={16} weight="bold" aria-hidden="true" /> : <Plus size={16} weight="bold" aria-hidden="true" />}
          </motion.button>
        </div>
      )}
    </motion.div>
  );
}
