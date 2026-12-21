import { motion, useReducedMotion } from "motion/react";
import { Button } from "@looq-store/shared/ui";
import { useAdmin } from "../../lib/context";
import { Brand } from "../Shell";

export function Frame({ children, wide = false }) {
  const reduced = useReducedMotion();
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-tile/60 px-4 py-10">
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent-soft blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-24 h-72 w-72 rounded-full bg-ink/5 blur-3xl" />
      <motion.main
        initial={reduced ? false : { opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className={`relative w-full ${wide ? "max-w-lg" : "max-w-md"} rounded-sheet border border-border bg-surface p-7 shadow-float sm:p-9`}
      >
        {children}
      </motion.main>
    </div>
  );
}

export function BootScreen() {
  return (
    <Frame>
      <Brand />
      <div className="mt-8 flex flex-col gap-3" role="status" aria-label="Loading">
        <div className="h-4 w-2/3 animate-pulse rounded-pill bg-tile" />
        <div className="h-12 animate-pulse rounded-tile bg-tile" />
        <div className="h-12 animate-pulse rounded-tile bg-tile" />
      </div>
    </Frame>
  );
}

export function BootError() {
  const { bootError, bootstrap, signOut } = useAdmin();
  return (
    <Frame>
      <Brand />
      <h1 className="mt-8 text-display">Can't reach the platform</h1>
      <p className="mt-2 text-body text-ink-muted">{bootError?.message || "The API did not answer."}</p>
      <div className="mt-6 flex gap-2">
        <Button onClick={bootstrap}>Retry</Button>
        <Button variant="ghost" onClick={signOut}>Sign out</Button>
      </div>
    </Frame>
  );
}
