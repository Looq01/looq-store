import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowSquareOut, CheckCircle, Coins, Columns, Hourglass, Info, Layout, Megaphone, Package, Plus, Receipt, Rocket, Storefront, Warning, WarningCircle, WarningDiamond } from "@phosphor-icons/react";
import { Button, EmptyState, SkeletonBlock } from "@looq-store/shared/ui";
import { formatMoney } from "@looq-store/shared";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { fmtDateTime, fmtNum, safeHttpUrl, useAsync, useStorefrontUrl } from "../lib/util";
import { Card, ErrorState, PageHeader, Stagger, StaggerItem, StatusPill } from "../components/common";

function StatTile({ icon: Icon, label, value, hint, tone, to }) {
  const body = (
    <div className="flex h-full flex-col justify-between gap-4 rounded-card border border-border bg-surface p-4 transition-shadow hover:shadow-float">
      <div className="flex items-center justify-between gap-2">
        <span className="text-label text-ink-muted">{label}</span>
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-tile ${tone === "danger" ? "bg-danger/10 text-danger" : tone === "warning" ? "bg-warning/10 text-warning" : "bg-tile text-ink"}`}>
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>
      <div className="min-w-0">
        <p className="truncate text-display tabular-nums text-ink">{value}</p>
        <p className="mt-0.5 min-h-4 text-caption text-ink-muted">{hint || "\u00A0"}</p>
      </div>
    </div>
  );
  return to ? <Link to={to} className="block h-full rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">{body}</Link> : body;
}

function QuickAction({ icon: Icon, title, text, to, href, disabled, reason }) {
  const inner = (
    <>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-tile bg-tile text-ink"><Icon size={20} aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-label font-semibold text-ink">{title}</span>
        <span className="block truncate text-caption text-ink-muted">{disabled ? reason : text}</span>
      </span>
      {href ? <ArrowSquareOut size={16} className="shrink-0 text-ink-muted" aria-hidden="true" /> : <ArrowRight size={16} className="shrink-0 text-ink-muted" aria-hidden="true" />}
    </>
  );
  const cls = "flex items-center gap-3 rounded-card border border-border bg-surface p-3 text-left transition-colors";
  if (disabled) return <div className={`${cls} cursor-not-allowed opacity-60`} aria-disabled="true">{inner}</div>;
  const focus = "hover:bg-tile/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink";
  return href
    ? <a href={href} target="_blank" rel="noopener noreferrer" className={`${cls} ${focus}`}>{inner}</a>
    : <Link to={to} className={`${cls} ${focus}`}>{inner}</Link>;
}

const SEV = {
  error: { Icon: WarningCircle, cls: "text-danger bg-danger/10" },
  warning: { Icon: Warning, cls: "text-warning bg-warning/10" },
  info: { Icon: Info, cls: "text-ink-muted bg-tile" },
};

/** Everything below comes from data we already load: SourceInfo, stats, mapping status, auth providers, tenant flags. */
function buildAttention({ info, storefront, stats, mapping, providers, tenant, isAdmin }) {
  const out = [];
  if (storefront && !storefront.onboarded) out.push({ sev: "info", title: "Finish setting up your store", text: "A 2-minute guided setup: name, logo, connect & map your data, footer details.", to: "/onboarding", cta: "Start setup" });
  const ms = mapping?.state;
  if (ms === "needs_mapping" || ms === "needs_remap") {
    const errs = (mapping.issues || []).filter((i) => i.severity === "error").length;
    out.push({ sev: ms === "needs_mapping" ? "error" : "warning", title: ms === "needs_mapping" ? "Map your columns to go live" : "Your sheet's columns changed", text: ms === "needs_mapping" ? "Your catalogue stays offline until you confirm how your columns match our fields." : `${mapping.issues?.length || 0} thing${mapping.issues?.length === 1 ? "" : "s"} to review${errs ? `, ${errs} blocking` : ""}. The previous mapping keeps serving what it can.`, to: "/source/mapping", cta: "Map columns" });
  } else if (ms === "ok" && (mapping.issues || []).some((i) => i.severity !== "info")) {
    const n = mapping.issues.filter((i) => i.severity !== "info").length;
    out.push({ sev: "warning", title: `${n} data issue${n === 1 ? "" : "s"} in your sheet`, text: "Some rows have problems (empty prices, missing categories…). They may be skipped in the store.", to: "/source/mapping", cta: "Review & fix" });
  }
  if (info && !info.catalogLive && ms !== "needs_mapping") out.push({ sev: "error", title: "Your catalogue isn't live", text: "Required columns are missing in your source, so the storefront shows no products.", to: "/source", cta: "See what's missing" });
  if (info && info.catalogLive && !info.checkoutEnabled) out.push({ sev: "warning", title: "Checkout is off", text: info.checkoutDisabledReason || `${info.label} is read-only — shoppers can browse but not order.`, to: "/source", cta: "Data source" });
  if (stats?.pendingOrders) out.push({ sev: "warning", title: `${fmtNum(stats.pendingOrders)} order${stats.pendingOrders === 1 ? "" : "s"} need action`, text: "Move them on to processing or shipped.", to: "/orders", cta: "Open orders" });
  if (stats?.lowStock) out.push({ sev: "warning", title: `${fmtNum(stats.lowStock)} variant${stats.lowStock === 1 ? " is" : "s are"} running out`, text: "Restock soon so they don't sell out.", to: "/products", cta: "View products" });
  if (isAdmin && providers?.requireEmailVerification) out.push({ sev: "info", title: "Email verification is on", text: "New accounts must confirm their email — make sure your platform can send mail, or people won't be able to sign in.", to: "/settings/auth", cta: "Sign-in settings" });
  if (isAdmin && tenant?.features?.ai === false) out.push({ sev: "info", title: "AI is switched off", text: "Turn on the shopper assistant and Ask AI in Store settings.", to: "/settings/store", cta: "Store settings" });
  return out;
}

export default function Dashboard() {
  const { info, storefront, tenant, isAdmin } = useAdmin();
  const navigate = useNavigate();
  const [storeUrl] = useStorefrontUrl();
  const stats = useAsync(() => api.stats(), []);
  const recent = useAsync(() => api.orders({ limit: 6, page: 1 }), []);
  const mapping = useAsync(() => api.mapping().catch(() => null), []);
  const providers = useAsync(() => (isAdmin ? api.authProviders().catch(() => null) : Promise.resolve(null)), [isAdmin]);
  const s = stats.data;
  const cur = s?.currency || info?.currency || "INR";
  const catalogEdit = !!info?.capabilities?.catalogEdit;
  const storeHref = safeHttpUrl(storeUrl);
  const attention = buildAttention({ info, storefront, stats: s, mapping: mapping.data, providers: providers.data, tenant, isAdmin });
  const mappable = ["gsheet", "excel", "csv"].includes(info?.source);

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`A quick look at ${storefront?.storeName || "your store"} today.`}
        actions={<Button variant="secondary" icon={Storefront} onClick={() => navigate("/storefront")}>Customise storefront</Button>}
      />

      {stats.error && !s ? (
        <Card><ErrorState error={stats.error} onRetry={stats.reload} /></Card>
      ) : (
        <Stagger className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {!s ? Array.from({ length: 5 }, (_, i) => <SkeletonBlock key={i} className="h-[124px]" rounded="rounded-card" />) : (
            <>
              <StaggerItem><StatTile icon={Receipt} label="Orders" value={fmtNum(s.orders)} to="/orders" /></StaggerItem>
              <StaggerItem><StatTile icon={Coins} label="Revenue" value={formatMoney(s.revenue, cur)} /></StaggerItem>
              <StaggerItem><StatTile icon={Hourglass} label="Pending" value={fmtNum(s.pendingOrders)} hint={s.pendingOrders ? "need action" : "all caught up"} tone={s.pendingOrders ? "warning" : undefined} to="/orders" /></StaggerItem>
              <StaggerItem><StatTile icon={Package} label="Products" value={fmtNum(s.products)} to="/products" /></StaggerItem>
              <StaggerItem><StatTile icon={WarningDiamond} label="Low stock" value={fmtNum(s.lowStock)} hint={s.lowStock ? "variants running out" : "stock looks fine"} tone={s.lowStock ? "danger" : undefined} to="/products" /></StaggerItem>
            </>
          )}
        </Stagger>
      )}

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Needs attention" description={attention.length ? `${attention.length} thing${attention.length === 1 ? "" : "s"} worth a look` : undefined} bodyClassName="p-0">
            {(mapping.loading && !mapping.data && !attention.length) ? (
              <div role="status" aria-label="Loading" className="flex flex-col gap-3 p-4"><SkeletonBlock className="h-14 w-full" /><SkeletonBlock className="h-14 w-full" /></div>
            ) : attention.length === 0 ? (
              <p className="flex items-center gap-2 px-5 py-6 text-body text-ink"><CheckCircle size={22} weight="fill" className="text-success" aria-hidden="true" /> Everything looks good — nothing needs your attention.</p>
            ) : (
              <ul>
                {attention.map((a) => {
                  const v = SEV[a.sev];
                  return (
                    <li key={a.title} className="flex flex-col gap-3 border-b border-border/70 px-5 py-4 last:border-0 sm:flex-row sm:items-center">
                      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-tile ${v.cls}`}><v.Icon size={20} weight="fill" aria-hidden="true" /></span>
                      <div className="min-w-0 flex-1"><p className="text-body font-semibold text-ink">{a.title}</p><p className="text-caption text-ink-muted">{a.text}</p></div>
                      <Link to={a.to} className="shrink-0"><Button size="sm" variant="secondary" icon={a.to === "/onboarding" ? Rocket : undefined}>{a.cta}</Button></Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card title="Recent orders" bodyClassName="p-0" action={<Link to="/orders" className="-my-3 -mr-3 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-tile px-3 text-label text-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">View all</Link>}>
            {recent.loading && !recent.data ? (
              <div role="status" aria-label="Loading" className="flex flex-col gap-3 p-4">{Array.from({ length: 4 }, (_, i) => <SkeletonBlock key={i} className="h-12 w-full" />)}</div>
            ) : recent.error && !recent.data ? (
              <ErrorState error={recent.error} onRetry={recent.reload} />
            ) : !recent.data?.items?.length ? (
              <EmptyState icon={Receipt} title="No orders yet" description="New orders will appear here as soon as shoppers check out." />
            ) : (
              <ul>
                {recent.data.items.map((o) => (
                  <li key={o.id} className="border-b border-border/70 last:border-0">
                    <Link to={`/orders?open=${encodeURIComponent(o.id)}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-tile/70 focus-visible:bg-tile focus-visible:outline-none">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-body font-semibold text-ink">#{o.number} <span className="font-normal text-ink-muted">· {o.address?.fullName}</span></p>
                        <p className="text-caption text-ink-muted">{fmtDateTime(o.createdAt)} · {o.lines?.reduce((n, l) => n + l.qty, 0)} item(s)</p>
                      </div>
                      <StatusPill status={o.status} />
                      <span className="w-20 text-right text-body font-semibold tabular-nums">{formatMoney(o.total, o.currency)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card title="Quick actions">
          <div className="flex flex-col gap-2">
            <QuickAction icon={Columns} title="Map columns" text="Match your sheet's columns to ours" to="/source/mapping" disabled={!!info && !mappable} reason="Only for Google Sheet, Excel and CSV sources" />
            <QuickAction icon={Layout} title="Add a homepage section" text="Hero, banner, product rail…" to="/homepage" />
            <QuickAction icon={Megaphone} title="Review ads" text="Placements, providers, direct ads" to="/ads" />
            <QuickAction icon={Storefront} title="Open storefront" text="See your shop as shoppers do" href={storeHref} disabled={!storeHref} reason="Set the storefront address on the Storefront page" />
            <QuickAction icon={Plus} title="Add a product" text="Create a new product" to="/products?new=1" disabled={!catalogEdit} reason={`Products come from ${info?.label || "your source"} — edit them there`} />
            <QuickAction icon={Receipt} title="Manage orders" text="Update statuses, see addresses" to="/orders" />
          </div>
        </Card>
      </div>
    </>
  );
}
