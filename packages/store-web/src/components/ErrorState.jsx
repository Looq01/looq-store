import { CloudSlash, WarningCircle } from "@phosphor-icons/react";
import { EmptyState } from "@looq-store/shared/ui";

/** Friendly failure block with retry. `error` may be an ApiError. */
export default function ErrorState({ error, onRetry, title, className = "" }) {
  const offline = error?.isNetwork;
  return (
    <EmptyState
      className={className}
      icon={offline ? CloudSlash : WarningCircle}
      title={title || (offline ? "We can't reach the store" : "Something went wrong")}
      description={error?.message || "Please try again in a moment."}
      actionLabel={onRetry ? "Try again" : undefined}
      onAction={onRetry}
    />
  );
}
