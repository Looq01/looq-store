import { useMemo } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, ArrowsClockwise, HandCoins, Lock, Truck } from "@phosphor-icons/react";
import { EmptyState, Img } from "@looq-store/core/ui";
import { Package } from "@phosphor-icons/react";
import { api } from "../lib/api";
import { useSWR } from "../lib/swr";
import { useCategories, useStore } from "../store/StoreProvider";
import Container from "../components/Container";
import Reveal from "../components/Reveal";
import SectionHeading from "../components/SectionHeading";
import ProductRail from "../components/ProductRail";
import ErrorState from "../components/ErrorState";
import usePageTitle from "../hooks/usePageTitle";

const ease = [0.22, 1, 0.36, 1];

function Hero() {
  const { config } = useStore();
  const reduced = useReducedMotion();
  const h = config.hero;
  const item = (i) => ({ initial: reduced ? false : { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay: 0.08 * i, ease } });
  return (
    <section aria-label="Featured" className="bg-tile">
      <Container className="grid items-center gap-8 py-8 sm:py-12 lg:grid-cols-2 lg:gap-14 lg:py-14 xl:gap-20">
        <div className="order-2 lg:order-1">
          {h.eyebrow && <motion.p {...item(0)} className="mb-3 text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">{h.eyebrow}</motion.p>}
          <motion.h1 {...item(1)} className="text-balance text-[36px] font-extrabold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[48px] lg:text-[60px]">{h.title || config.storeName}</motion.h1>
          {h.subtitle && <motion.p {...item(2)} className="mt-4 max-w-md text-[16px] leading-6 text-ink-muted sm:text-[17px]">{h.subtitle}</motion.p>}
          <motion.div {...item(3)} className="mt-7 flex flex-wrap items-center gap-3">
            <Link to="/shop" className="group inline-flex h-12 items-center gap-2 rounded-[12px] bg-ink px-6 text-body font-semibold text-bg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
              {h.cta || "Shop now"}
              <ArrowRight size={18} weight="bold" className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
            <Link to="/track" className="inline-flex h-12 items-center rounded-[12px] px-4 text-body font-semibold text-ink hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">Track an order</Link>
          </motion.div>
        </div>
        <motion.div
          className="order-1 overflow-hidden rounded-card lg:order-2"
          initial={reduced ? false : { opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease }}
        >
          <Img src={h.imageUrl} alt={h.title || config.storeName} ratio={null} priority sizes="(min-width:1024px) 50vw, 100vw" className="h-[300px] sm:h-[420px] lg:h-[520px] xl:h-[600px]" />
        </motion.div>
      </Container>
    </section>
  );
}

/** Cover photo for a category: first product we already have, otherwise a tiny 1-item query (cached). */
function useCover(name, known) {
  const need = !known;
  const { data } = useSWR(`products:cover:${name}`, () => api.products({ category: name, limit: 1 }), { ttl: 300000, enabled: need });
  return known || data?.items?.[0]?.images?.[0] || "";
}

function RoundTile({ category, known }) {
  const cover = useCover(category.name, known);
  return (
    <li className="w-[76px] shrink-0">
      <Link to={`/c/${encodeURIComponent(category.name)}`} className="group flex flex-col items-center gap-1.5 rounded-tile text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
        <span className="block h-[72px] w-[72px] overflow-hidden rounded-full bg-tile ring-1 ring-border transition-transform duration-300 group-active:scale-95">
          <Img src={cover} alt="" ratio={null} sizes="72px" />
        </span>
        <span className="line-clamp-2 w-full break-words text-[12px] font-medium leading-4 text-ink">{category.name}</span>
      </Link>
    </li>
  );
}

/** Phones: a swipeable row of round category tiles (no scrollbar), like a shopping-app home screen. */
function RoundCategories({ categories, covers }) {
  if (!categories.length) return null;
  return (
    <section aria-label="Shop by category" className="pt-4 md:hidden">
      <Container>
        <ul className="no-scrollbar -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-1">
          {categories.slice(0, 16).map((c) => <RoundTile key={c.name} category={c} known={covers[c.name]} />)}
        </ul>
      </Container>
    </section>
  );
}

function CategoryTiles({ categories, covers }) {
  if (!categories.length) return null;
  return (
    <section aria-label="Shop by category" className="hidden pt-12 md:block lg:pt-16">
      <Container>
        <SectionHeading eyebrow="Browse" title="Shop by category" to="/shop" cta="Shop all" />
        <div className="grid grid-cols-3 gap-5 lg:grid-cols-4 lg:gap-6">
          {categories.slice(0, 8).map((c, i) => (
            <Reveal key={c.name} delay={Math.min(i, 6) * 0.05}>
              <CategoryTile category={c} known={covers[c.name]} />
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}

function CategoryTile({ category: c, known }) {
  const cover = useCover(c.name, known);
  return (
    <Link to={`/c/${encodeURIComponent(c.name)}`} className="group relative block overflow-hidden rounded-card bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
      <Img src={cover} alt="" ratio="4/5" imgClassName="transition-transform duration-700 ease-ls-out group-hover:scale-105" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4 text-white">
        <div className="min-w-0">
          <p className="truncate text-[17px] font-bold leading-6 tracking-[-0.01em]">{c.name}</p>
          <p className="text-caption text-white/80">{c.count} {c.count === 1 ? "item" : "items"}</p>
        </div>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-pill bg-white/90 text-ink transition-transform duration-300 group-hover:translate-x-0.5"><ArrowRight size={14} weight="bold" aria-hidden="true" /></span>
      </div>
    </Link>
  );
}

function Usps() {
  const { source, money } = useStore();
  const items = [
    source.freeShippingOver > 0 && { Icon: Truck, title: "Free shipping", text: `On orders over ${money(source.freeShippingOver)}` },
    source.paymentMethods.includes("cod") && { Icon: HandCoins, title: "Cash on delivery", text: "Pay when your order arrives" },
    { Icon: ArrowsClockwise, title: "Easy returns", text: "Hassle-free returns and exchanges" },
    { Icon: Lock, title: "Secure checkout", text: "Your details stay private" },
  ].filter(Boolean);
  return (
    <section aria-label="Why shop with us" className="mt-14 sm:mt-20">
      <Container>
        <ul className="grid grid-cols-2 gap-3 rounded-card border border-border p-4 sm:gap-6 sm:p-6 lg:grid-cols-4">
          {items.map(({ Icon, title, text }, i) => (
            <Reveal as="li" key={title} delay={i * 0.06} className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-tile bg-tile text-ink" aria-hidden="true"><Icon size={22} /></span>
              <div className="min-w-0">
                <p className="text-label font-semibold text-ink">{title}</p>
                <p className="text-caption text-ink-muted">{text}</p>
              </div>
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  );
}

export default function Home() {
  const { config, source } = useStore();
  usePageTitle(null);
  const { categories, error: catError } = useCategories();
  const fresh = useSWR("products:home:new", () => api.products({ sort: "newest", limit: 14 }), { ttl: 30000 });
  const featured = useSWR("products:home:featured", () => api.products({ sort: "featured", limit: 14 }), { ttl: 30000 });

  const covers = useMemo(() => {
    const m = {};
    for (const p of [...(fresh.data?.items || []), ...(featured.data?.items || [])]) if (p.category && !m[p.category] && p.images?.[0]) m[p.category] = p.images[0];
    return m;
  }, [fresh.data, featured.data]);

  const newItems = fresh.data?.items || [];
  const featItems = (featured.data?.items || []).filter((p) => p.isFeatured);
  const down = fresh.error && !fresh.data;
  const empty = !fresh.loading && !down && newItems.length === 0;

  return (
    <>
      {!down && !catError && <RoundCategories categories={categories} covers={covers} />}
      <Hero />
      {down && <Container className="py-10"><ErrorState error={fresh.error} onRetry={() => { fresh.refetch(); featured.refetch(); }} /></Container>}
      {!down && !source.catalogLive && (
        <Container className="pt-10">
          <div role="status" className="rounded-card border border-border bg-tile p-5 text-center">
            <p className="text-label font-semibold">Our catalogue is being set up</p>
            <p className="mt-1 text-body text-ink-muted">Products will show up here as soon as they're ready. Please check back shortly.</p>
          </div>
        </Container>
      )}
      {empty && source.catalogLive && (
        <Container><EmptyState icon={Package} title="No products yet" description={`${config.storeName} hasn't added anything to the shop yet.`} /></Container>
      )}
      {!down && !catError && <CategoryTiles categories={categories} covers={covers} />}
      {!down && !empty && (
        <section aria-label="New arrivals" className="pt-12 sm:pt-16">
          <Container>
            <SectionHeading eyebrow="Just in" title="New arrivals" to="/shop?sort=newest" />
            <ProductRail products={newItems} loading={fresh.loading} label="New arrivals" />
          </Container>
        </section>
      )}
      <Usps />
      {featItems.length > 0 && (
        <section aria-label="Featured" className="pt-14 sm:pt-20">
          <Container>
            <SectionHeading eyebrow="Handpicked" title="Featured" to="/shop?sort=featured" />
            <ProductRail products={featItems.slice(0, 12)} loading={featured.loading} label="Featured" />
          </Container>
        </section>
      )}
      {!down && !empty && (
        <Reveal className="mt-14 sm:mt-20">
          <Container>
            <div className="flex flex-col items-start justify-between gap-5 rounded-card bg-ink p-7 text-bg sm:flex-row sm:items-center sm:p-10">
              <div>
                <p className="text-[22px] font-extrabold tracking-[-0.02em] sm:text-[28px]">Find your next favourite</p>
                <p className="mt-1 text-body text-bg/70">Explore everything in {config.storeName}.</p>
              </div>
              <Link to="/shop" className="inline-flex h-12 shrink-0 items-center gap-2 rounded-[12px] bg-bg px-6 text-body font-semibold text-ink transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bg focus-visible:ring-offset-2 focus-visible:ring-offset-ink">
                Browse the shop <ArrowRight size={18} weight="bold" aria-hidden="true" />
              </Link>
            </div>
          </Container>
        </Reveal>
      )}
    </>
  );
}
