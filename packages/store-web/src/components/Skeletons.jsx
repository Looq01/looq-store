import { Skeleton, ProductSkeleton } from "@looq-store/core/ui";
import Container from "./Container";

export function ProductGridSkeleton({ count = 8, className = "" }) {
  return (
    <div className={`grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 ${className}`} role="status" aria-label="Loading products">
      {Array.from({ length: count }, (_, i) => <ProductSkeleton key={i} />)}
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
    <Container className="grid gap-8 py-6 lg:grid-cols-2 lg:gap-14 lg:py-10" role="status" aria-label="Loading product">
      <Skeleton className="aspect-[4/5] w-full" rounded="rounded-card" />
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" rounded="rounded-pill" />
        <Skeleton className="h-8 w-4/5" rounded="rounded-pill" />
        <Skeleton className="h-6 w-32" rounded="rounded-pill" />
        <Skeleton className="mt-6 h-11 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </Container>
  );
}
