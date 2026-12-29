import { Check } from "@phosphor-icons/react";
import Container from "../../components/Container";
import StoreImg from "../../components/StoreImg";
import { useStore } from "../../store/StoreProvider";
import { api } from "../../lib/api";
import { useSWR } from "../../lib/swr";

/** The shop's own banner photo: first hero slide with an image, else the legacy hero image, else its newest product. */
function useBannerImage() {
  const { config } = useStore();
  const sections = Array.isArray(config.home?.sections) ? config.home.sections : [];
  const slide = sections
    .filter((s) => s?.type === "hero" && s.enabled !== false)
    .flatMap((s) => s.props?.slides || [])
    .find((x) => x?.media?.kind !== "video" && x?.media?.url);
  const own = slide?.media.url || config.hero?.imageUrl || "";
  const { data } = useSWR(own ? null : "auth:banner", () => api.products({ sort: "newest", limit: 4 }), { ttl: 60000, enabled: !own });
  return own || (data?.items || []).find((p) => p.images?.[0])?.images[0] || "";
}

export const ACCOUNT_PERKS = ["All your orders in one place", "Faster checkout with your saved address", "Your wishlist on every device"];

function Perks({ items, light }) {
  return (
    <ul className="space-y-2.5">
      {items.map((t) => (
        <li key={t} className={`flex items-start gap-2.5 text-body ${light ? "text-white" : "text-ink"}`}>
          <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${light ? "bg-white/20" : "bg-accent-soft text-ink"}`} aria-hidden="true"><Check size={12} weight="bold" /></span>
          {t}
        </li>
      ))}
    </ul>
  );
}

/**
 * Layout for every auth page. Desktop: the shop's banner photo with a few reasons to sign in beside the form.
 * Phone: just the form, with the reasons underneath, so the first thing you see is what you came for.
 */
export default function AuthShell({ title, subtitle, children, footer, perks }) {
  const { config } = useStore();
  const banner = useBannerImage();
  const side = perks?.length > 0;
  const form = (
    <div className="w-full">
      <h1 className="text-[28px] font-extrabold leading-9 tracking-[-0.02em] text-ink sm:text-[32px] sm:leading-10">{title}</h1>
      {subtitle && <p className="mt-2 text-body text-ink-muted">{subtitle}</p>}
      <div className="mt-6 rounded-card border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] sm:p-7">{children}</div>
      {footer && <p className="mt-5 text-center text-body text-ink-muted">{footer}</p>}
      {side && <div className="mt-8 border-t border-border pt-6 lg:hidden"><Perks items={perks} /></div>}
    </div>
  );
  if (!side) {
    return <Container size="narrow" className="py-8 sm:py-14"><div className="mx-auto w-full max-w-md">{form}</div></Container>;
  }
  return (
    <Container className="py-8 sm:py-12 lg:py-14">
      <div className="mx-auto grid w-full max-w-md items-stretch gap-10 lg:max-w-5xl lg:grid-cols-[1fr_minmax(0,440px)] lg:gap-14">
        <aside className="relative hidden min-h-[560px] overflow-hidden rounded-card bg-ink lg:block" aria-hidden="true">
          {banner && <div className="absolute inset-0"><StoreImg src={banner} alt="" ratio={null} maxWidth={1200} sizes="50vw" imgClassName="object-[center_25%]" /></div>}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10" />
          <div className="absolute inset-x-0 bottom-0 p-8">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/80">{config.storeName}</p>
            <p className="mt-2 max-w-sm text-[26px] font-extrabold leading-8 tracking-[-0.02em] text-white">An account makes the next order quicker.</p>
            <div className="mt-6"><Perks items={perks} light /></div>
          </div>
        </aside>
        <div className="flex flex-col justify-center">{form}</div>
      </div>
    </Container>
  );
}

export function FormError({ children }) {
  if (!children) return null;
  return <p role="alert" className="rounded-tile bg-danger/10 px-3 py-2.5 text-body text-danger">{children}</p>;
}
export function FormNotice({ children, tone = "info" }) {
  if (!children) return null;
  return <p role="status" className={`rounded-tile px-3 py-2.5 text-body ${tone === "success" ? "bg-success/10 text-success" : "bg-tile text-ink"}`}>{children}</p>;
}
