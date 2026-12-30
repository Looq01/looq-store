import { useEffect, useRef, useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { IconButton } from "@looq-store/shared/ui";
import useDensity from "../hooks/useDensity";
import ProductCard from "./ProductCard";
import { SponsoredCard } from "../ads/providers/sponsored";
import { CardSkeleton } from "./Skeletons";

/** Horizontally scrolling product rail (same card width as the grid) with desktop arrows. `ad` = items are sponsored (labelled + tracked under `adPlacement`). */
export default function ProductRail({ products, loading = false, count = 6, label = "Products", ad = false, adPlacement = "home.betweenRails" }) {
  const density = useDensity();
  const ref = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const scroll = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: "smooth" });

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => { el.removeEventListener("scroll", update); ro?.disconnect(); };
  }, [products, loading]);

  const scrollable = !loading && !(edge.start && edge.end);
  return (
    <div className="relative">
      <div ref={ref} data-density={density} role="list" aria-label={label} className="ls-rail ls-rail--bleed">
        {loading
          ? Array.from({ length: count }, (_, i) => <CardSkeleton key={i} />)
          : products.map((p, i) => (
              <div key={p.id} role="listitem">
                {ad ? <SponsoredCard product={p} placement={adPlacement} /> : <ProductCard product={p} index={i} rail reveal />}
              </div>
            ))}
      </div>
      {scrollable && !edge.start && <IconButton icon={CaretLeft} label="Scroll left" variant="solid" className="!absolute -left-4 top-[34%] z-10 hidden bg-surface shadow-float lg:grid" onClick={() => scroll(-1)} tooltip={false} />}
      {scrollable && !edge.end && <IconButton icon={CaretRight} label="Scroll right" variant="solid" className="!absolute -right-4 top-[34%] z-10 hidden bg-surface shadow-float lg:grid" onClick={() => scroll(1)} tooltip={false} />}
    </div>
  );
}
