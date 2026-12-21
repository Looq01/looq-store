import { useCallback, useEffect, useState } from "react";

/** Whole seconds left until `until` (ms timestamp). `start(seconds)` begins a new countdown. */
export default function useCountdown() {
  const [until, setUntil] = useState(0);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!until) { setLeft(0); return undefined; }
    const tick = () => {
      const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) setUntil(0);
    };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [until]);
  const start = useCallback((seconds) => setUntil(Date.now() + Math.max(1, Number(seconds) || 60) * 1000), []);
  return { left, start };
}

export const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
