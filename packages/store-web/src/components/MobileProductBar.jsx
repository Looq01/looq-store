import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, MagnifyingGlass } from "@phosphor-icons/react";
import { IconButton } from "@looq-store/shared/ui";
import Logo from "./Logo";
import SearchBox from "./SearchBox";
import { BagAction, WishlistAction } from "./HeaderBits";

/** Phone-only compact header for product pages: back · store name (→ home) · search · wishlist · bag. */
export default function MobileProductBar() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [searching, setSearching] = useState(false);
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate("/shop"));
  return (
    <div className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-md lg:hidden">
      <div className="flex h-14 items-center gap-0.5 px-2">
        <IconButton icon={ArrowLeft} label="Back" onClick={back} />
        <div className="min-w-0 flex-1 px-1.5">
          <Logo height="h-7" className="max-w-full" />
        </div>
        <IconButton icon={MagnifyingGlass} label="Search" onClick={() => setSearching((s) => !s)} aria-expanded={searching} />
        <WishlistAction />
        <BagAction />
      </div>
      <AnimatePresence initial={false}>
        {searching && (
          <motion.div
            className="overflow-hidden border-t border-border"
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <div className="px-3 py-2.5"><SearchBox autoFocus onDone={() => setSearching(false)} /></div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
