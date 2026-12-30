import { Suspense, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useOutlet } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowSquareOut, Columns, CreditCard, DotsThreeOutline, Gear, Layout, LockKey, Megaphone, Package, PaintBrush, PlugsConnected, Receipt, ShareNetwork, ShoppingBag, SignOut, SquaresFour, Storefront, UploadSimple, UsersThree } from "@phosphor-icons/react";
import { IconButton, Button, BottomSheet } from "@looq-store/shared/ui";
import { useAdmin } from "../lib/context";
import { useBilling } from "../lib/billing";
import { AskAIButton, AssistantPanel } from "../assistant";
import { safeHttpUrl, useStorefrontUrl } from "../lib/util";
import SourceBadge from "./SourceBadge";
import { PageFallback } from "./common";
import { PlanBanner } from "./billing/Plan";

const NAV = [
  { to: "/", label: "Dashboard", icon: SquaresFour, end: true },
  { to: "/products", label: "Products", icon: Package },
  { to: "/orders", label: "Orders", icon: Receipt },
  { to: "/homepage", label: "Homepage", icon: Layout },
  { to: "/storefront", label: "Storefront", icon: Storefront },
  { to: "/branding", label: "Branding", icon: PaintBrush },
  { to: "/ads", label: "Ads", icon: Megaphone },
  { to: "/source", label: "Source", icon: PlugsConnected, end: true },
  { to: "/source/mapping", label: "Map columns", icon: Columns },
  { to: "/import", label: "Import", icon: UploadSimple },
];
/** Owner/admin-only settings group. */
const SETTINGS = [
  { to: "/settings/auth", label: "Sign-in & accounts", icon: LockKey },
  { to: "/settings/users", label: "Users", icon: UsersThree },
  { to: "/settings/store", label: "Store", icon: Gear },
  { to: "/settings/orders", label: "Orders & payments", icon: ShoppingBag },
  { to: "/settings/integrations", label: "Integrations", icon: ShareNetwork },
  { to: "/settings/billing", label: "Plan & billing", icon: CreditCard },
];
const PRIMARY = NAV.slice(0, 4); // mobile tab bar; the rest live in the "More" sheet
const MORE = NAV.slice(4);
/** Pages with a side-by-side live preview get extra width. */
const WIDE = ["/homepage", "/storefront", "/branding", "/ads", "/source/mapping"];

const SPRING = { type: "spring", stiffness: 420, damping: 36 };

export function Brand({ className = "" }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-tile bg-ink" aria-hidden="true">
        <span className="relative block h-4 w-4 rounded-full border-[3px] border-white">
          <span className="absolute -right-2 -top-2 h-2.5 w-2.5 rounded-full bg-accent" />
        </span>
      </span>
      <div className="leading-tight">
        {/* One word. "looq.admin" split the brand with a dot, which is the one thing this name must
            never do - looqstore.com is a single word. "Admin" is a tag beside it, not part of it. */}
        <p className="whitespace-nowrap text-[1.0625rem] font-extrabold tracking-tight text-ink">
          looqstore<span className="ml-1.5 rounded-pill border border-ink/15 bg-surface px-1.5 py-0.5 align-middle text-caption font-bold uppercase tracking-wide text-ink">Admin</span>
        </p>
        <p className="text-caption text-ink-muted">Store management</p>
      </div>
    </div>
  );
}

function SideLink({ to, label, icon: Icon, end }) {
  return (
    <NavLink to={to} end={end} className="group relative rounded-tile outline-none focus-visible:ring-2 focus-visible:ring-ink">
      {({ isActive }) => (
        <span className={`relative flex h-9 items-center gap-3 px-3 text-label transition-colors ${isActive ? "text-primary-ink" : "text-ink-muted group-hover:text-ink"}`}>
          {isActive && <motion.span layoutId="side-active" transition={SPRING} className="absolute inset-0 rounded-tile bg-primary" aria-hidden="true" />}
          {!isActive && <span className="absolute inset-0 rounded-tile bg-tile opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />}
          <Icon size={20} weight={isActive ? "fill" : "regular"} className="relative" aria-hidden="true" />
          <span className="relative">{label}</span>
        </span>
      )}
    </NavLink>
  );
}

/** Scrolls as one piece (links, settings and the account cards), so nothing ever sits on top of a link on a short screen. */
function SideNav({ showSettings, settings, children }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
      <nav aria-label="Main" className="flex flex-col gap-0.5">
        {NAV.map((n) => <SideLink key={n.to} {...n} />)}
      </nav>
      {showSettings && (
        <nav aria-labelledby="settings-nav" className="flex flex-col gap-0.5">
          <p id="settings-nav" className="px-3 pb-1 text-caption font-semibold uppercase tracking-widest text-ink-muted">Settings</p>
          {settings.map((n) => <SideLink key={n.to} {...n} />)}
        </nav>
      )}
      {children}
    </div>
  );
}

function TabBar({ showSettings, settings }) {
  const loc = useLocation();
  const [more, setMore] = useState(false);
  const moreActive = [...MORE, ...(showSettings ? settings : [])].some((m) => loc.pathname.startsWith(m.to));
  useEffect(() => setMore(false), [loc.pathname]);
  const cell = "relative flex h-16 w-full flex-col items-center justify-center gap-1 outline-none focus-visible:bg-tile";
  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="mx-auto grid max-w-xl grid-cols-5">
          {PRIMARY.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink to={to} end={end} className={cell}>
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="tab-active" transition={SPRING} className="absolute inset-x-3 top-0 h-[3px] rounded-b-pill bg-accent" aria-hidden="true" />}
                    <Icon size={22} weight={isActive ? "fill" : "regular"} className={isActive ? "text-ink" : "text-ink-muted"} aria-hidden="true" />
                    <span className={`text-[12px] font-medium leading-none ${isActive ? "text-ink" : "text-ink-muted"}`}>{label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
          <li>
            <button type="button" aria-haspopup="dialog" aria-expanded={more} onClick={() => setMore(true)} className={cell}>
              {moreActive && <motion.span layoutId="tab-active" transition={SPRING} className="absolute inset-x-3 top-0 h-[3px] rounded-b-pill bg-accent" aria-hidden="true" />}
              <DotsThreeOutline size={22} weight={moreActive ? "fill" : "regular"} className={moreActive ? "text-ink" : "text-ink-muted"} aria-hidden="true" />
              <span className={`text-[12px] font-medium leading-none ${moreActive ? "text-ink" : "text-ink-muted"}`}>More</span>
            </button>
          </li>
        </ul>
      </nav>
      <BottomSheet open={more} onClose={() => setMore(false)} title="More">
        <ul className="grid grid-cols-2 gap-2 pb-2">
          {[...MORE, ...(showSettings ? settings : [])].map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink to={to} end={end} className={({ isActive }) => `flex h-14 items-center gap-3 rounded-card border px-4 text-body font-medium outline-none focus-visible:ring-2 focus-visible:ring-ink ${isActive ? "border-primary bg-primary text-primary-ink" : "border-border bg-surface text-ink hover:bg-tile"}`}>
                <Icon size={22} aria-hidden="true" /> {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </BottomSheet>
    </>
  );
}

/** A new shop starts with sample products; say so everywhere until the owner connects their own catalogue. */
function SampleDataBanner() {
  const { tenant } = useAdmin();
  const loc = useLocation();
  if (!tenant?.sampleData || loc.pathname.startsWith("/source")) return null;
  return (
    <div className="border-b border-warning/30 bg-warning/10 px-4 py-2.5 text-center text-label text-ink">
      <span className="mr-1.5 rounded-pill bg-warning/25 px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em]">Sample data</span>
      These are sample products so you can see how your shop looks. Customers can see them but can't order them yet, until you connect your own catalogue.{" "}
      <Link to="/source" className="font-semibold underline underline-offset-2">Connect your Google Sheet, Excel or CSV</Link>
    </div>
  );
}

export default function Shell() {
  const { info, storefront, signOut, user, isAdmin } = useAdmin();
  const [storeUrl] = useStorefrontUrl();
  const reduced = useReducedMotion();
  const loc = useLocation();
  const outlet = useOutlet();
  const navigate = useNavigate();
  const prompted = useRef(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const href = safeHttpUrl(storeUrl);
  const { billing } = useBilling();
  // "Plan & billing" only exists on the hosted service
  const settings = billing?.enabled ? SETTINGS : SETTINGS.filter((n) => n.to !== "/settings/billing");

  // First run: offer the onboarding wizard once per browser session.
  useEffect(() => {
    if (!storefront || storefront.onboarded || prompted.current) return;
    prompted.current = true;
    let seen = false;
    try { seen = sessionStorage.getItem("looq.onboardingPrompted") === "1"; sessionStorage.setItem("looq.onboardingPrompted", "1"); } catch { /* blocked */ }
    if (!seen && loc.pathname === "/") navigate("/onboarding", { replace: true });
  }, [storefront, loc.pathname, navigate]);

  useEffect(() => { window.scrollTo?.({ top: 0 }); }, [loc.pathname]);

  return (
    <div className="min-h-dvh bg-primary-wash transition-[padding] duration-300 ease-ls-out lg:grid lg:grid-cols-[248px_minmax(0,1fr)]" style={{ paddingRight: "var(--ai-w, 0px)" }}>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-4 border-r border-border bg-surface px-3 py-5 lg:flex">
        <Brand className="shrink-0 px-2" />
        <SideNav showSettings={isAdmin} settings={settings}>
          <div className="mt-auto flex shrink-0 flex-col gap-2 pt-2">
            {user && (
              <div className="rounded-card border border-border px-3 py-2">
                <p className="truncate text-label font-semibold text-ink">{user.name || user.email}</p>
                <p className="truncate text-caption text-ink-muted">{user.email} · {user.role}</p>
              </div>
            )}
            <div className="rounded-card bg-tile p-3 text-caption text-ink-muted">
              <p className="font-medium text-ink">Your data stays yours</p>
              <p className="mt-0.5">Sheets & files are never modified — orders go to their own tabs.</p>
            </div>
          </div>
        </SideNav>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-surface/90 px-4 backdrop-blur sm:gap-3 lg:px-8">
          <Brand className="lg:hidden [&>div]:hidden sm:[&>div]:block" />
          <div className="min-w-0 flex-1 lg:flex-none"><div className="flex justify-end lg:justify-start"><SourceBadge info={info} /></div></div>
          <div className="hidden flex-1 lg:block" />
          <AskAIButton />
          {href ? (
            <a href={href} target="_blank" rel="noopener noreferrer"
              className="ls-hit hidden h-9 items-center gap-1.5 rounded-pill px-3 text-label text-ink transition-colors hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink sm:inline-flex">
              Open storefront <ArrowSquareOut size={15} aria-hidden="true" />
            </a>
          ) : null}
          {href && (
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label="Open storefront"
              className="ls-hit ls-apart-end grid h-9 w-9 place-items-center rounded-pill text-ink transition-colors hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink sm:hidden">
              <ArrowSquareOut size={20} aria-hidden="true" />
            </a>
          )}
          {confirmOut ? (
            <div className="flex items-center gap-1">
              <Button size="sm" variant="danger" onClick={signOut}>Sign out</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmOut(false)}>Stay</Button>
            </div>
          ) : (
            <IconButton icon={SignOut} label="Sign out" size="sm" onClick={() => setConfirmOut(true)} />
          )}
        </header>

        <PlanBanner />
        <SampleDataBanner />
        <main className={`mx-auto w-full flex-1 px-4 pb-28 pt-6 lg:px-8 lg:pb-12 lg:pt-8 ${WIDE.includes(loc.pathname) ? "max-w-[1680px]" : "max-w-[1200px]"}`}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={loc.pathname}
              initial={reduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6, transition: { duration: 0.12 } }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <Suspense fallback={<PageFallback />}>
                {outlet}
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <TabBar showSettings={isAdmin} settings={settings} />
      <AssistantPanel />
    </div>
  );
}
