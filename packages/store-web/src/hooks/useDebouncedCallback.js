import { useCallback, useEffect, useRef } from "react";

/** Stable debounced function; `.flush()` runs a pending call now, `.cancel()` drops it. Cleans up on unmount. */
export default function useDebouncedCallback(fn, ms = 250) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const timer = useRef(null);
  const pending = useRef(null);
  const cancel = useCallback(() => { clearTimeout(timer.current); timer.current = null; pending.current = null; }, []);
  const flush = useCallback(() => {
    if (timer.current === null) return;
    clearTimeout(timer.current);
    timer.current = null;
    const a = pending.current;
    pending.current = null;
    if (a) fnRef.current(...a);
  }, []);
  const call = useCallback((...args) => {
    pending.current = args;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, ms);
  }, [ms, flush]);
  useEffect(() => cancel, [cancel]);
  call.flush = flush;
  call.cancel = cancel;
  return call;
}
