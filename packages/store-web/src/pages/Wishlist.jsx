import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Heart, X } from "@phosphor-icons/react";
import { BottomSheet, Button, EmptyState, Truncate, toast } from "@looq-store/core/ui";
import { percentOff } from "@looq-store/core";
import { api } from "../lib/api";
import { onInvalidate } from "../lib/swr";
import { available } from "../lib/format";
import { findVariant, initialSelection, hasOptions } from "../lib/options";
import StoreImg from "../components/StoreImg";
import { useStore } from "../store/StoreProvider";
import { useWishlist } from "../store/WishlistProvider";
import useDensity from "../hooks/useDensity";
import usePageTitle from "../hooks/usePageTitle";
import Container from "../components/Container";
import ErrorState from "../components/ErrorState";
import ProductOptions from "../components/ProductOptions";
import { CardSkeleton } from "../components/Skeletons";

const CHUNK = 24;

/** Fetches the wishlisted products (by id, in chunks). Ids the server no longer returns are dropped from the list. */
function useWishlistProducts(ids, drop) {
  const [state, setState] = useState({ map: {}, loading: ids.length > 0, error: null });
  const idsRef = useRef(ids);
  idsRef.current = ids;
  const mapRef = useRef({});
  const req = useRef(0);

  const load = useCallback(async ({ silent = false } = {}) => {
    const list = idsRef.current;
    const id = ++req.current;
    if (!list.length) { mapRef.current = {}; setState({ map: {}, loading: false, error: null }); return; }
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const chunks = [];
      for (let i = 0; i < list.length; i += CHUNK) chunks.push(list.slice(i, i + CHUNK));
      const pages = await Promise.all(chunks.map((c) => api.products({ ids: c.join(","), limit: CHUNK })));
      if (id !== req.current) return;
      const map = {};
      for (const p of pages.flatMap((r) => r.items || [])) map[p.id] = p;
      mapRef.current = map;
      setState({ map, loading: false, error: null });
      drop(list.filter((x) => !map[x]));
    } catch (error) {
      if (id !== req.current) return;
      setState((s) => ({ ...s, loading: false, error }));
    }
  }, [drop]);

  const key = ids.join(",");
  useEffect(() => {
    const missing = idsRef.current.some((x) => !(x in mapRef.current));
    if (missing || idsRef.current.length === 0) load({ silent: Object.keys(mapRef.current).length > 0 });
  }, [key, load]);

  useEffect(() => onInvalidate((prefix) => {
    if (!"products".startsWith(prefix) && !prefix.startsWith("products")) return;
    load({ silent: true });
  }), [load]);

  return { ...state, reload: load };
}

function WishlistCard({ product }) {
  const { money, addItem, openCart } = useStore();
  const { remove } = useWishlist();
  const navigate = useNavigate();
  const photo = useRef(null);
  const [sheet, setSheet] = useState(false);
  const [sel, setSel] = useState(() => initialSelection(product));
  const [busy, setBusy] = useState(false);

  const soldOut = product.stock === 0 || !product.variants.some(available);
  const off = percentOff(product.price, product.compareAtPrice);
  const needsChoice = hasOptions(product) || product.variants.length > 1;
  const chosen = needsChoice ? findVariant(product, sel) : product.variants[0];
  const url = `/product/${encodeURIComponent(product.handle)}`;

  const move = async (variant) => {
    if (!variant || busy) return;
    const r = photo.current?.getBoundingClientRect();
    setBusy(true);
    const ok = await addItem(product, variant, 1, { silent: true, from: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null });
    setBusy(false);
    if (ok) {
      setSheet(false);
      remove(product.id, { quiet: true });
      toast.success("Moved to bag", { action: { label: "View bag", onClick: openCart } });
    }
  };

  return (
    <li className="relative min-w-0 font-inter">
      <div className="relative">
        <Link to={url} className="block rounded-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
          <div ref={photo} className="relative aspect-[3/4] w-full overflow-hidden rounded-tile bg-tile">
            <StoreImg src={product.images?.[0]} alt={product.title} ratio={null} maxWidth={400} imgClassName={soldOut ? "opacity-70" : ""} />
            {soldOut && <span className="absolute left-2 top-2 rounded-pill bg-ink px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-bg">Sold out</span>}
          </div>
        </Link>
        <button
          type="button"
          onClick={() => remove(product.id)}
          aria-label={`Remove ${product.title} from wishlist`}
          className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-pill bg-surface/90 text-ink shadow-float backdrop-blur transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1"
        >
          <X size={16} weight="bold" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-2.5 min-w-0">
        {product.brand && <Truncate className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink">{product.brand}</Truncate>}
        <Truncate className="mt-0.5 text-[13px] leading-[18px] text-ink-muted">{product.title}</Truncate>
        <p className="mt-1 flex min-w-0 items-baseline gap-1.5 text-[14px] leading-[18px]">
          <span className="shrink-0 font-semibold text-ink">{money(product.price, product.currency)}</span>
          {off > 0 && <span className="shrink-0 text-[12px] text-ink-muted line-through">{money(product.compareAtPrice, product.currency)}</span>}
          {off > 0 && <span className="truncate text-[12px] font-semibold text-accent">({off}% OFF)</span>}
        </p>
        <Button size="sm" variant="secondary" fullWidth className="mt-3" disabled={soldOut} loading={busy && !sheet} onClick={() => (needsChoice ? setSheet(true) : move(product.variants[0]))}>
          {soldOut ? "Sold out" : "Move to bag"}
        </Button>
      </div>

      <BottomSheet open={sheet} onClose={() => setSheet(false)} title="Select an option">
        <div className="flex items-start gap-3 pb-4">
          <div className="w-16 shrink-0 overflow-hidden rounded-tile"><StoreImg src={product.images?.[0]} alt="" ratio="3/4" maxWidth={64} sizes="64px" /></div>
          <div className="min-w-0">
            <p className="line-clamp-2 text-body font-medium text-ink">{product.title}</p>
            {chosen && <p className="mt-1 text-body font-semibold text-ink">{money(chosen.price, product.currency)}</p>}
          </div>
        </div>
        <ProductOptions product={product} sel={sel} onSelect={setSel} />
        <div className="mt-6 grid grid-cols-2 gap-2">
          <Button variant="secondary" size="lg" onClick={() => navigate(url)}>View product</Button>
          <Button size="lg" loading={busy} disabled={!chosen || !available(chosen)} disabledReason={chosen && !available(chosen) ? "This option is sold out" : undefined} onClick={() => move(chosen)}>Move to bag</Button>
        </div>
      </BottomSheet>
    </li>
  );
}

export default function Wishlist() {
  usePageTitle("Wishlist");
  const { ids, drop } = useWishlist();
  const density = useDensity();
  const navigate = useNavigate();
  const { map, loading, error, reload } = useWishlistProducts(ids, drop);
  const items = ids.map((id) => map[id]).filter(Boolean);

  return (
    <Container className="py-6 sm:py-8 lg:py-10">
      <header className="mb-6">
        <h1 className="text-[28px] font-extrabold leading-9 tracking-[-0.02em] text-ink sm:text-[36px] sm:leading-[44px]">Wishlist</h1>
        {ids.length > 0 && <p className="mt-1 text-body text-ink-muted" aria-live="polite">{ids.length} {ids.length === 1 ? "item" : "items"} saved on this device</p>}
      </header>

      {ids.length === 0 ? (
        <EmptyState icon={Heart} title="Your wishlist is empty" description="Tap the heart on any product to save it here for later." actionLabel="Start shopping" onAction={() => navigate("/shop")} />
      ) : loading && items.length === 0 ? (
        <div data-density={density} className="ls-grid" role="status" aria-label="Loading your wishlist">
          {Array.from({ length: Math.min(ids.length, 8) }, (_, i) => <CardSkeleton key={i} />)}
        </div>
      ) : error && items.length === 0 ? (
        <ErrorState error={error} onRetry={() => reload()} />
      ) : (
        <ul data-density={density} className="ls-grid" aria-label="Wishlist products">
          {items.map((p) => <WishlistCard key={p.id} product={p} />)}
        </ul>
      )}
    </Container>
  );
}
