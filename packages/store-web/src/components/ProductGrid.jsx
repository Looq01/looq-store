import useDensity from "../hooks/useDensity";
import ProductCard from "./ProductCard";
import { CardSkeleton } from "./Skeletons";

/** Plain (non-windowed) responsive grid for short lists: wishlist, homepage grids. The listing page uses VirtualGrid. */
export default function ProductGrid({ products = [], loading = false, skeletons = 10, side = false, className = "", priorityCount = 0, ...rest }) {
  const density = useDensity();
  return (
    <div data-density={density} className={`ls-grid ${side ? "ls-grid--side" : ""} ${className}`} {...(loading ? { role: "status", "aria-label": "Loading products" } : {})} {...rest}>
      {loading
        ? Array.from({ length: skeletons }, (_, i) => <CardSkeleton key={i} />)
        : products.map((p, i) => <ProductCard key={p.id} product={p} index={i} reveal priority={i < priorityCount} />)}
    </div>
  );
}
