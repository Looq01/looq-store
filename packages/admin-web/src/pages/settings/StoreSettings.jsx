import { useEffect, useState } from "react";
import { CheckCircle, CreditCard, Plugs, Robot, XCircle } from "@phosphor-icons/react";
import { Button, Input, SkeletonBlock, Switch, toast } from "@looq-store/shared/ui";
import { api } from "../../lib/api";
import { useAdmin } from "../../lib/context";
import { errMsg, stable, useAsync, useUnsavedGuard } from "../../lib/util";
import { Card, ErrorState, PageHeader, Pill } from "../../components/common";

function Fact({ icon: Icon, label, value, on, children }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-tile bg-tile text-ink"><Icon size={20} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-body font-semibold text-ink">{label}
          <Pill tone={on === undefined ? "neutral" : on ? "success" : "neutral"}>{on === true && <CheckCircle size={12} weight="fill" aria-hidden="true" />}{on === false && <XCircle size={12} weight="fill" aria-hidden="true" />}{value}</Pill>
        </p>
        <p className="mt-0.5 text-caption text-ink-muted">{children}</p>
      </div>
    </li>
  );
}

export default function StoreSettings() {
  const { loadTenant, loadStorefront } = useAdmin();
  const q = useAsync(async () => { const r = await api.tenant(); return r?.tenant || r; }, []);
  const [form, setForm] = useState(null);
  const [base, setBase] = useState("");
  const [saving, setSaving] = useState(false);
  const [okFlag, setOkFlag] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => { if (q.data && !form) { const f = { name: q.data.name || "", aiEnabled: !!q.data.aiEnabled }; setForm(f); setBase(stable(f)); } }, [q.data, form]);
  const dirty = !!form && stable(form) !== base;
  useUnsavedGuard(dirty);

  if (q.error && !form) return (<><PageHeader title="Store" /><Card><ErrorState error={q.error} onRetry={q.reload} title="Couldn't load store settings" /></Card></>);
  if (!form) return <div role="status" aria-label="Loading" className="flex flex-col gap-4"><SkeletonBlock className="h-9 w-48" rounded="rounded-pill" /><SkeletonBlock className="h-48 w-full" rounded="rounded-card" /><SkeletonBlock className="h-56 w-full" rounded="rounded-card" /></div>;

  const t = q.data;
  const save = async () => {
    if (!form.name.trim()) { setErr("Give your store a name."); return; }
    setSaving(true); setErr("");
    try {
      const res = await api.saveTenant({ name: form.name.trim(), aiEnabled: form.aiEnabled });
      const n = { name: (res?.name ?? form.name).trim(), aiEnabled: res?.aiEnabled ?? form.aiEnabled };
      setForm(n); setBase(stable(n)); setOkFlag(true);
      loadTenant(); loadStorefront().catch(() => {});
      toast.success("Store settings saved");
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };

  return (
    <>
      <PageHeader title="Store" description="The basics of your store on the platform." />
      <div className="flex max-w-3xl flex-col gap-6">
        <Card title="General">
          <div className="flex flex-col gap-5">
            <Input label="Store name" maxLength={60} value={form.name} onChange={(e) => { setForm((f) => ({ ...f, name: e.target.value })); setErr(""); }} error={err} />
            <Switch label="AI assistants" description="Turns on the shopper assistant on your storefront and “Ask AI” for you and your team." checked={form.aiEnabled} onChange={(aiEnabled) => setForm((f) => ({ ...f, aiEnabled }))} />
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" disabled={!dirty || saving} onClick={() => { setForm(JSON.parse(base)); setErr(""); }}>Discard</Button>
            <Button loading={saving} success={okFlag} onSuccessDone={() => setOkFlag(false)} disabled={!dirty} onClick={save}>Save</Button>
          </div>
        </Card>

        <Card title="Platform status" description="Set by the platform — shown here so you know what's on. You can't change these here.">
          <ul className="divide-y divide-border/70">
            <Fact icon={Plugs} label="Backend" value={t.backend === "medusa" ? "Medusa" : "looq platform"} >
              {t.backend === "medusa" ? "Products, carts and checkout run on your own Medusa. The platform keeps your storefront settings, ads and AI." : "Products, carts and orders run on the looq platform, from your Google Sheet, Excel or CSV."}
            </Fact>
            <Fact icon={CreditCard} label="AI can complete payment" value={t.aiCanCompletePayment ? "Yes" : "No"} on={!!t.aiCanCompletePayment}>
              The assistant can help shoppers pick products, fill in their address and build a cart — but it can never take payment on its own. The final “Pay” is always a person's click, unless your store uses our hosted Medusa <em>and</em> you've explicitly enabled it.
            </Fact>
            <Fact icon={Robot} label="MCP access (buy &amp; sell from other tools)" value={t.mcpEnabled ? "Included" : "Not included"} on={!!t.mcpEnabled}>
              Lets other AI tools and spreadsheets work with your store directly. This is a plan entitlement.
            </Fact>
          </ul>
        </Card>
      </div>
    </>
  );
}
