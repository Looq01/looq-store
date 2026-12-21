import { useRef } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { IconButton, ProductSkeleton } from "@looq-store/core/ui";
import ProductCard from "./ProductCard";

/** Horizontally snapping product rail with desktop arrows. */
export default function ProductRail({ products, loading = false, count = 4 }) {
  const ref = useRef(null);
  const scroll = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: "smooth" });
  return (
    <div className="relative">
      <div ref={ref} className="no-scrollbar snap-rail -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:gap-5 sm:px-6 lg:mx-0 lg:px-0">
        {loading
          ? Array.from({ length: count }, (_, i) => <ProductSkeleton key={i} className="w-[44vw] shrink-0 sm:w-[28vw] lg:w-[calc((100%-3.75rem)/4)]" />)
          : products.map((p, i) => (
              <div key={p.id} className="w-[44vw] shrink-0 sm:w-[28vw] lg:w-[calc((100%-3.75rem)/4)]">
                <ProductCard product={p} index={i} />
              </div>
            ))}
      </div>
      {!loading && products.length > 4 && (
        <>
          <IconButton icon={CaretLeft} label="Scroll left" variant="solid" className="absolute -left-5 top-[38%] hidden bg-surface shadow-float lg:grid" onClick={() => scroll(-1)} tooltip={false} />
          <IconButton icon={CaretRight} label="Scroll right" variant="solid" className="absolute -right-5 top-[38%] hidden bg-surface shadow-float lg:grid" onClick={() => scroll(1)} tooltip={false} />
        </>
      )}
    </div>
  );
}
