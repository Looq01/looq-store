/** Shimmering placeholder block. Size it with className (e.g. "h-4 w-24", "aspect-[4/5]"). */
export default function Skeleton({ className = "", rounded = "rounded-tile" }) {
  return <div aria-hidden="true" className={`animate-pulse bg-tile ${rounded} ${className}`} />;
}

export function ProductSkeleton({ className = "" }) {
  return (
    <div className={`min-w-0 ${className}`} role="status" aria-label="Loading">
      <Skeleton className="aspect-[4/5] w-full" />
      <Skeleton className="mt-2 h-3 w-1/3" rounded="rounded-pill" />
      <Skeleton className="mt-1.5 h-4 w-4/5" rounded="rounded-pill" />
      <Skeleton className="mt-1.5 h-4 w-1/4" rounded="rounded-pill" />
    </div>
  );
}
