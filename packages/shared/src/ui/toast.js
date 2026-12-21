import { useSyncExternalStore } from "react";

/**
 * Tiny toast store (no deps, no redux).
 *   import { toast } from "@looq-store/shared";
 *   toast.success("Added to cart");
 *   toast.error("Couldn't save", { action: { label: "Retry", onClick: retry } });
 *   toast.undo("Item removed", () => restore());
 * type: success | error | warning | info
 * Options: title, duration (ms, default by type; 0 = sticky), href (whole toast clickable), action {label,onClick|href}.
 */
const DURATION = { success: 3500, info: 4500, warning: 6000, error: 7000 };
const MAX_VISIBLE = 3;

let toasts = [];
let seq = 0;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export function dismissToast(id) {
  const before = toasts.length;
  toasts = toasts.filter((t) => t.id !== id);
  if (toasts.length !== before) emit();
}

export function pushToast(type, message, opts = {}) {
  const dupe = toasts.find((t) => t.type === type && t.message === message && !t.action);
  const id = dupe ? dupe.id : `t${++seq}`;
  const t = {
    id,
    rev: (dupe?.rev || 0) + 1, // bumping rev restarts the timer of a repeated toast
    type,
    message,
    title: opts.title,
    href: opts.href,
    action: opts.action,
    onClick: opts.onClick,
    duration: opts.duration ?? DURATION[type] ?? 4500,
    createdAt: Date.now(),
  };
  toasts = dupe ? toasts.map((x) => (x.id === id ? t : x)) : [...toasts, t].slice(-MAX_VISIBLE - 3);
  emit();
  return id;
}

const make = (type) => (message, opts) => pushToast(type, message, opts);
export const toast = Object.assign((message, opts) => pushToast("info", message, opts), {
  success: make("success"),
  error: make("error"),
  warning: make("warning"),
  info: make("info"),
  undo: (message, onUndo, opts = {}) =>
    pushToast("info", message, { duration: 6000, ...opts, action: { label: "Undo", onClick: onUndo } }),
  dismiss: dismissToast,
});

export function useToasts() {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => toasts
  );
}
