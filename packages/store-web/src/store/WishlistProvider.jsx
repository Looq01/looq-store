import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@looq-store/core/ui";
import { API_BASE } from "../lib/api";

const Ctx = createContext(null);
export const useWishlist = () => useContext(Ctx);

/** Scoped by API base so two stores on one origin (or dev vs prod) never share a list. */
const KEY = `looq.wishlist:${API_BASE || "same-origin"}`;
const MAX = 100;

function read() {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
}
function write(ids) {
  try { window.localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* private mode: keep in memory only */ }
}

/** Client-side wishlist (product ids, newest first) persisted in localStorage and synced across tabs. */
export default function WishlistProvider({ children }) {
  const [ids, setIds] = useState(read);
  const idsRef = useRef(ids);
  idsRef.current = ids;

  useEffect(() => {
    const onStorage = (e) => { if (e.key === KEY || e.key === null) setIds(read()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const commit = useCallback((next) => {
    idsRef.current = next;
    setIds(next);
    write(next);
  }, []);

  const add = useCallback((id, { quiet = false } = {}) => {
    if (!id || idsRef.current.includes(id)) return;
    commit([id, ...idsRef.current].slice(0, MAX));
    if (!quiet) toast.success("Saved to wishlist", { action: { label: "View", href: "/wishlist" }, duration: 3000 });
  }, [commit]);

  const remove = useCallback((id, { quiet = false } = {}) => {
    if (!idsRef.current.includes(id)) return;
    const at = idsRef.current.indexOf(id);
    commit(idsRef.current.filter((x) => x !== id));
    if (!quiet) {
      toast.undo("Removed from wishlist", () => {
        if (idsRef.current.includes(id)) return;
        const cur = [...idsRef.current];
        cur.splice(Math.min(at, cur.length), 0, id);
        commit(cur);
      });
    }
  }, [commit]);

  const toggle = useCallback((id) => (idsRef.current.includes(id) ? remove(id) : add(id)), [add, remove]);
  /** Silently drop ids the server no longer knows about (product deleted / archived). */
  const drop = useCallback((gone) => {
    const set = new Set(gone);
    const next = idsRef.current.filter((x) => !set.has(x));
    if (next.length !== idsRef.current.length) commit(next);
  }, [commit]);

  const value = useMemo(() => {
    const set = new Set(ids);
    return { ids, count: ids.length, has: (id) => set.has(id), add, remove, toggle, drop };
  }, [ids, add, remove, toggle, drop]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
