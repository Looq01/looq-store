import { Lock } from "@phosphor-icons/react";
import { useStore } from "../store/StoreProvider";

/** Non-dismissible notice shown wherever ordering is unavailable (read-only catalogue sources). */
export default function CheckoutBanner({ className = "", compact = false }) {
  const { source } = useStore();
  if (source.checkoutEnabled) return null;
  return (
    <div role="status" className={`flex items-start gap-3 rounded-card border border-warning/40 bg-warning/10 ${compact ? "p-3" : "p-4"} text-ink ${className}`}>
      <Lock size={20} weight="bold" className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-label font-semibold">Ordering is paused</p>
        <p className="mt-0.5 text-caption text-ink-muted">{source.checkoutDisabledReason || "This store isn't taking orders right now."}</p>
      </div>
    </div>
  );
}
