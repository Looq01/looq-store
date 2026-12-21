import useDensity from "../hooks/useDensity";
import ProductCard from "./ProductCard";
import { CardSkeleton } from "./Skeletons";

/** Responsive product grid (2/3/4/5/6 columns, gaps follow config.layout.density). `side` = a filter sidebar sits next to it. */
export default function ProductGrid({ products = [], loading = false, skeletons = 10, side = false, className = "", priorityCount = 5, ...rest }) {
  const density = useDensity();
  return (
    <div data-density={density} className={`ls-grid ${side ? "ls-grid--side" : ""} ${className}`} {...(loading ? { role: "status", "aria-label": "Loading products" } : {})} {...rest}>
      {loading
        ? Array.from({ length: skeletons }, (_, i) => <CardSkeleton key={i} />)
        : products.map((p, i) => <ProductCard key={p.id} product={p} index={i} priority={i < priorityCount} />)}
    </div>
  );
}
