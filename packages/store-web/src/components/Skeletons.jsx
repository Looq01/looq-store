import { Skeleton } from "@looq-store/core/ui";
import useDensity from "../hooks/useDensity";
import Container from "./Container";

/** Skeleton with the same 3:4 photo + text block as ProductCard, so loading never shifts the layout. */
export function CardSkeleton({ className = "" }) {
  return (
    <div className={`min-w-0 ${className}`} aria-hidden="true">
      <Skeleton className="aspect-[3/4] w-full" />
      <Skeleton className="mt-2.5 h-3 w-1/3" rounded="rounded-pill" />
      <Skeleton className="mt-1.5 h-3.5 w-4/5" rounded="rounded-pill" />
      <Skeleton className="mt-1.5 h-4 w-1/4" rounded="rounded-pill" />
    </div>
  );
}

export function ProductGridSkeleton({ count = 8, className = "", side = false }) {
  const density = useDensity();
  return (
    <div data-density={density} className={`ls-grid ${side ? "ls-grid--side" : ""} ${className}`} role="status" aria-label="Loading products">
      {Array.from({ length: count }, (_, i) => <CardSkeleton key={i} />)}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <Container className="py-8" role="status" aria-label="Loading">
      <Skeleton className="h-8 w-48" rounded="rounded-pill" />
      <Skeleton className="mt-3 h-4 w-72 max-w-full" rounded="rounded-pill" />
      <ProductGridSkeleton className="mt-8" count={4} />
    </Container>
  );
}

export function ProductPageSkeleton() {
  return (
    <div role="status" aria-label="Loading product">
      <Skeleton className="aspect-[4/5] max-h-[78dvh] w-full lg:hidden" rounded="rounded-none" />
    <Container className="grid gap-8 py-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-14 lg:py-10">
      <div className="hidden grid-cols-2 gap-3 lg:grid">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[3/4] w-full" rounded="rounded-tile" />)}
      </div>
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" rounded="rounded-pill" />
        <Skeleton className="h-8 w-4/5" rounded="rounded-pill" />
        <Skeleton className="h-6 w-32" rounded="rounded-pill" />
        <Skeleton className="mt-6 h-11 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </Container>
    </div>
  );
}
