import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Coins, Package, PlugsConnected, Receipt, Storefront, Plus, Hourglass, WarningDiamond, UploadSimple, Rocket } from "@phosphor-icons/react";
import { Button, EmptyState, SkeletonBlock } from "@looq-store/shared/ui";
import { formatMoney } from "@looq-store/shared";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { fmtDateTime, fmtNum, useAsync } from "../lib/util";
import { Card, ErrorState, Notice, PageHeader, Stagger, StaggerItem, StatusPill } from "../components/common";

function StatTile({ icon: Icon, label, value, hint, tone, to }) {
  const body = (
    <div className="flex h-full flex-col gap-3 rounded-card border border-border bg-surface p-4 transition-shadow hover:shadow-float">
      <div className="flex items-center justify-between">
        <span className="text-label text-ink-muted">{label}</span>
        <span className={`grid h-8 w-8 place-items-center rounded-tile ${tone === "danger" ? "bg-danger/10 text-danger" : tone === "warning" ? "bg-warning/10 text-warning" : "bg-tile text-ink"}`}>
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>
      <div>
        <p className="text-display tabular-nums text-ink">{value}</p>
        {hint && <p className="mt-0.5 text-caption text-ink-muted">{hint}</p>}
      </div>
    </div>
  );
  return to ? <Link to={to} className="block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">{body}</Link> : body;
}

function QuickAction({ icon: Icon, title, text, to, disabled, reason }) {
  const inner = (
    <>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-tile bg-tile text-ink"><Icon size={20} aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-label font-semibold text-ink">{title}</span>
        <span className="block text-caption text-ink-muted">{disabled ? reason : text}</span>
      </span>
      <ArrowRight size={16} className="shrink-0 text-ink-muted" aria-hidden="true" />
    </>
  );
  const cls = "flex items-center gap-3 rounded-card border border-border bg-surface p-3.5 text-left transition-colors";
  return disabled ? (
    <div className={`${cls} cursor-not-allowed opacity-60`} aria-disabled="true">{inner}</div>
  ) : (
    <Link to={to} className={`${cls} hover:bg-tile/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink`}>{inner}</Link>
  );
}

export default function Dashboard() {
  const { info, storefront } = useAdmin();
  const navigate = useNavigate();
  const stats = useAsync(() => api.stats(), []);
  const recent = useAsync(() => api.orders({ limit: 6, page: 1 }), []);
  const s = stats.data;
  const cur = s?.currency || info?.currency || "INR";
  const catalogEdit = !!info?.capabilities?.catalogEdit;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`A quick look at ${storefront?.storeName || "your store"} today.`}
        actions={<Button variant="secondary" icon={Storefront} onClick={() => navigate("/storefront")}>Customise storefront</Button>}
      />

      <div className="mb-6 flex flex-col gap-3">
        {storefront && !storefront.onboarded && (
          <Notice
            tone="info"
            title="Finish setting up your store"
            action={<Button size="sm" icon={Rocket} onClick={() => navigate("/onboarding")}>Start setup</Button>}
          >
            A 2-minute guided setup: name, logo, connect &amp; validate your data, footer details.
          </Notice>
        )}
        {info && !info.catalogLive && (
          <Notice tone="error" title="Your catalogue isn't live" action={<Button size="sm" variant="secondary" onClick={() => navigate("/source")}>See what's missing</Button>}>
            Required columns are missing in your source, so the storefront shows no products.
          </Notice>
        )}
        {info && info.catalogLive && !info.checkoutEnabled && (
          <Notice tone="warning" title="Checkout is off">{info.checkoutDisabledReason || `${info.label} is read-only — shoppers can browse but not order.`}</Notice>
        )}
      </div>

      {stats.error && !s ? (
        <Card><ErrorState error={stats.error} onRetry={stats.reload} /></Card>
      ) : (
        <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {!s ? Array.from({ length: 5 }, (_, i) => <SkeletonBlock key={i} className="h-[116px]" rounded="rounded-card" />) : (
            <>
              <StaggerItem><StatTile icon={Receipt} label="Orders" value={fmtNum(s.orders)} to="/orders" /></StaggerItem>
              <StaggerItem><StatTile icon={Coins} label="Revenue" value={formatMoney(s.revenue, cur)} /></StaggerItem>
              <StaggerItem><StatTile icon={Hourglass} label="Pending" value={fmtNum(s.pendingOrders)} hint="need action" tone={s.pendingOrders ? "warning" : undefined} to="/orders" /></StaggerItem>
              <StaggerItem><StatTile icon={Package} label="Products" value={fmtNum(s.products)} to="/products" /></StaggerItem>
              <StaggerItem><StatTile icon={WarningDiamond} label="Low stock" value={fmtNum(s.lowStock)} hint="variants running out" tone={s.lowStock ? "danger" : undefined} to="/products" /></StaggerItem>
            </>
          )}
        </Stagger>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card
          title="Recent orders"
          bodyClassName="p-0"
          action={<Link to="/orders" className="text-label text-ink underline-offset-4 hover:underline">View all</Link>}
        >
          {recent.loading && !recent.data ? (
            <div role="status" aria-label="Loading" className="flex flex-col gap-3 p-4">
              {Array.from({ length: 4 }, (_, i) => <SkeletonBlock key={i} className="h-12 w-full" />)}
            </div>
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

        <Card title="Quick actions">
          <div className="flex flex-col gap-2">
            <QuickAction icon={Plus} title="Add a product" text="Create a new product" to="/products?new=1" disabled={!catalogEdit} reason={`Products come from ${info?.label || "your source"} — edit them there`} />
            <QuickAction icon={Receipt} title="Manage orders" text="Update statuses, see addresses" to="/orders" />
            <QuickAction icon={PlugsConnected} title="Check data source" text="Validate columns & download template" to="/source" />
            <QuickAction icon={UploadSimple} title="Import a file" text="Validate a CSV / Excel file" to="/import" />
            <QuickAction icon={Storefront} title="Customise storefront" text="Branding, hero, footer" to="/storefront" />
          </div>
        </Card>
      </div>
    </>
  );
}
