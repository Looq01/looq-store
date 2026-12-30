/** Shimmer placeholder. Size it with className (e.g. "h-4 w-24", "aspect-square w-full"). */
export default function SkeletonBlock({ className = "", rounded = "rounded-tile" }) {
  return (
    <span
      aria-hidden="true"
      className={`block animate-pulse bg-skeleton motion-reduce:animate-none ${rounded} ${className}`}
    />
  );
}

/** Convenience: grid of card skeletons matching ItemCard proportions. */
export function SkeletonGrid({ count = 8, className = "" }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 ${className}`}
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <SkeletonBlock className="aspect-square w-full" />
          <SkeletonBlock className="h-3 w-3/4" rounded="rounded-pill" />
          <SkeletonBlock className="h-3 w-1/2" rounded="rounded-pill" />
        </div>
      ))}
    </div>
  );
}

/** Convenience: stacked row skeletons for list screens. */
export function SkeletonList({ count = 5, className = "" }) {
  return (
    <div role="status" aria-label="Loading" className={`flex flex-col gap-3 ${className}`}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <SkeletonBlock className="h-16 w-16 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <SkeletonBlock className="h-3 w-2/3" rounded="rounded-pill" />
            <SkeletonBlock className="h-3 w-1/3" rounded="rounded-pill" />
          </div>
        </div>
      ))}
    </div>
  );
}
