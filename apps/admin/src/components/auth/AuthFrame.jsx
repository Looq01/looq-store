import { motion, useReducedMotion } from "motion/react";
import { Button } from "@looq-store/shared/ui";
import { useAdmin } from "../../lib/context";
import { Brand } from "../Shell";
import { ErrorText } from "../common";

export function Frame({ children, wide = false }) {
  const reduced = useReducedMotion();
  return (
    <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] bg-surface lg:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-rows-[1fr]">
      {/* Brand panel: a band on top on phones, the left half on desktop. Ink on yellow only; muted grey is too faint here. */}
      <div className="flex items-center justify-center bg-primary px-4 py-6 lg:sticky lg:top-0 lg:h-dvh lg:self-start lg:p-12">
        <Brand className="[&>div>p:last-child]:text-ink lg:gap-4 lg:[&>div>p:first-child]:text-[2.25rem] lg:[&>div>p:last-child]:text-body" />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] place-items-center px-4 py-8 lg:py-10">
        <motion.main
          initial={reduced ? false : { opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className={`w-full min-w-0 ${wide ? "max-w-lg" : "max-w-md"} rounded-sheet border border-border bg-surface p-7 shadow-float sm:p-9`}
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}

export function BootScreen() {
  return (
    <Frame>
      <Brand />
      <div className="mt-8 flex flex-col gap-3" role="status" aria-label="Loading">
        <div className="h-4 w-2/3 animate-pulse rounded-pill bg-border/70" />
        <div className="h-12 animate-pulse rounded-tile bg-border/70" />
        <div className="h-12 animate-pulse rounded-tile bg-border/70" />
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
      <ErrorText error={bootError} fallback="The API did not answer." className="mt-2" />
      <div className="mt-6 flex gap-2">
        <Button onClick={bootstrap}>Retry</Button>
        <Button variant="ghost" onClick={signOut}>Sign out</Button>
      </div>
    </Frame>
  );
}
