import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretLeft, CaretRight, Package, SignIn, SignOut, SquaresFour, UserCircle } from "@phosphor-icons/react";
import { Spinner } from "@looq-store/shared/ui";
import { prefetchChildren, useCategoryChildren, useCategoryTree } from "../hooks/useCategoryTree";
import { categoryHref } from "../lib/filters";
import { useAuth } from "../auth/AuthProvider";
import Sheet from "./Sheet";

const rowCls = "flex min-h-12 w-full items-center justify-between gap-3 border-b border-border px-5 text-left text-[17px] font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink";

function Level({ node, onPick, onClose }) {
  const tree = useCategoryTree(2);
  const { user, enabled, logout } = useAuth();
  const kids = useCategoryChildren(node?.handle, !!node);
  const src = node ? kids : tree;
  const items = src.items;
  const link = (to, label, extra) => <Link to={to} onClick={onClose} className={rowCls}>{label}{extra}</Link>;
  return (
    <div>
      {!node && (
        <>
          {link("/", "Home")}
          {link("/shop", "Shop all")}
        </>
      )}
      {node && link(categoryHref(node.handle), `All ${node.name}`, <span className="text-caption font-normal text-accent">View</span>)}
      {src.loading && <div className="grid h-24 place-items-center" role="status"><Spinner size={22} /></div>}
      {src.error && !items.length && <p className="px-5 py-4 text-body text-ink-muted">Couldn't load categories. <button type="button" onClick={() => src.refetch?.()} className="font-semibold text-accent underline">Retry</button></p>}
      {items.map((c) => <Fragment key={c.handle}>{c.hasChildren || c.children?.length ? (
        <button type="button" onClick={() => onPick(c)} onPointerDown={() => prefetchChildren(c.handle)} className={rowCls} aria-label={`${c.name}, show subcategories`}>
          <span className="min-w-0 truncate">{c.name}</span>
          <CaretRight size={16} weight="bold" className="shrink-0 text-ink-muted" aria-hidden="true" />
        </button>
      ) : link(categoryHref(c.handle), <span className="min-w-0 truncate">{c.name}</span>)}</Fragment>)}
      {!node && (
        <>
          {link("/categories", <span className="flex items-center gap-2"><SquaresFour size={20} aria-hidden="true" /> All categories</span>)}
          {enabled && (user
            ? <>
                {link("/account", <span className="flex items-center gap-2"><UserCircle size={20} aria-hidden="true" /> My account</span>)}
                {link("/account#orders", <span className="flex items-center gap-2"><Package size={20} aria-hidden="true" /> My orders</span>)}
              </>
            : link("/login", <span className="flex items-center gap-2"><SignIn size={20} aria-hidden="true" /> Log in / Sign up</span>))}
          {!(enabled && user) && link("/track", <span className="flex items-center gap-2"><Package size={20} aria-hidden="true" /> Track your order</span>)}
          {link("/p/contact", "Contact us")}
          {enabled && user && <button type="button" onClick={() => { onClose(); logout(); }} className={rowCls}><span className="flex items-center gap-2"><SignOut size={20} aria-hidden="true" /> Log out</span></button>}
        </>
      )}
    </div>
  );
}

/** Phone menu: top categories; tapping one drills into its children (loaded on demand) with a Back row. */
export default function MobileMenu({ open, onClose }) {
  const reduced = useReducedMotion();
  const [stack, setStack] = useState([]);
  const [dir, setDir] = useState(1);
  useEffect(() => { if (!open) { const t = setTimeout(() => setStack([]), 300); return () => clearTimeout(t); } return undefined; }, [open]);
  const node = stack[stack.length - 1] || null;
  const push = (c) => { setDir(1); setStack((s) => [...s, { handle: c.handle, name: c.name }]); };
  const pop = () => { setDir(-1); setStack((s) => s.slice(0, -1)); };
  return (
    <Sheet open={open} onClose={onClose} title={node ? node.name : "Menu"} height="full">
      <nav aria-label="Mobile">
        {node && (
          <button type="button" onClick={pop} className="sticky top-0 z-10 flex min-h-12 w-full items-center gap-2 border-b border-border bg-surface px-5 text-left text-label font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink">
            <CaretLeft size={16} weight="bold" aria-hidden="true" /> Back{stack.length > 1 ? ` to ${stack[stack.length - 2].name}` : ""}
          </button>
        )}
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div
            key={node?.handle || "root"}
            custom={dir}
            initial={reduced ? false : { opacity: 0, x: dir * 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: dir * -28 }}
            transition={{ duration: reduced ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            <Level node={node} onPick={push} onClose={onClose} />
          </motion.div>
        </AnimatePresence>
      </nav>
    </Sheet>
  );
}
