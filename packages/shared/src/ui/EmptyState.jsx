import { Tray } from "@phosphor-icons/react";
import Button from "./Button";

export default function EmptyState({ icon: Icon = Tray, title, description, actionLabel, onAction, className = "", as: Heading = "h3" }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 px-6 py-12 text-center font-inter ${className}`}>
      <span className="grid h-16 w-16 place-items-center rounded-card bg-primary-soft text-ink-muted" aria-hidden="true">
        <Icon size={28} />
      </span>
      <Heading className="max-w-full text-title text-ink line-clamp-2 break-words">{title}</Heading>
      {description && <p className="max-w-xs text-body text-ink-muted text-balance line-clamp-3">{description}</p>}
      {actionLabel && onAction && (
        <Button size="md" onClick={onAction} className="mt-2">{actionLabel}</Button>
      )}
    </div>
  );
}
