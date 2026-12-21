// KYF v2 motion tokens (mirror docs/design-system.md)
export const duration = { fast: 0.15, base: 0.25, slow: 0.4 }; // seconds
export const easeOut = [0.22, 1, 0.36, 1];
export const spring = { type: "spring", stiffness: 400, damping: 32 };
export const press = { scale: 0.97 };
export const STAGGER = 0.03; // 30ms

export const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: duration.base, ease: easeOut },
};

export const listContainer = (reduced = false) => ({
  hidden: {},
  show: { transition: { staggerChildren: reduced ? 0 : STAGGER } },
});

export const listItem = (reduced = false) => ({
  hidden: reduced ? { opacity: 1 } : { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: reduced ? 0 : duration.base, ease: easeOut } },
});

export const UNLIMITED_AT = 1000;
