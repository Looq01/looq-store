import { useMemo, useState } from "react";
import { Plus, UserCircle } from "@phosphor-icons/react";
import { Button, Dialog, EmptyState, Input, Switch, toast } from "@looq-store/shared/ui";
import { api, listOf } from "../../lib/api";
import { useAdmin } from "../../lib/context";
import { errMsg, fmtDate, useAsync } from "../../lib/util";
import { Card, DataTable, ErrorState, MiniSelect, Notice, PageHeader, Pill, TableSkeleton } from "../../components/common";

const ROLES = [{ value: "customer", label: "Customer" }, { value: "staff", label: "Staff" }, { value: "admin", label: "Admin" }];
const ROLE_HELP = { customer: "Shops on your store. No admin access.", staff: "Can manage products, orders, homepage and ads.", admin: "Everything, including users and settings." };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function CreateDialog({ open, onClose, onCreated }) {
  const [f, setF] = useState({ name: "", email: "", password: "", role: "staff" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (p) => { setF((s) => ({ ...s, ...p })); setErrors({}); };
  const reset = () => { setF({ name: "", email: "", password: "", role: "staff" }); setErrors({}); };

  const submit = async () => {
    const e = {};
    if (!f.name.trim()) e.name = "Enter a name";
    if (!EMAIL_RE.test(f.email.trim())) e.email = "Enter a valid email";
    if (f.password.length < 8) e.password = "Use at least 8 characters";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const res = await api.createUser({ name: f.name.trim(), email: f.email.trim(), password: f.password, role: f.role });
      toast.success("User created");
      reset();
      onCreated(res?.user || res);
    } catch (err) {
      if (err.status === 409) setErrors({ email: "An account with this email already exists." });
      else toast.error(errMsg(err));
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onClose={() => { reset(); onClose(); }} size="md" title="Add a user" description="They can sign in right away with this password — ask them to change it after."
      footer={<><Button variant="ghost" onClick={() => { reset(); onClose(); }}>Cancel</Button><Button loading={busy} onClick={submit}>Create user</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex flex-col gap-4" noValidate autoComplete="off">
        <Input label="Name" value={f.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} data-autofocus />
        <Input label="Email" type="email" inputMode="email" autoCapitalize="none" value={f.email} onChange={(e) => set({ email: e.target.value })} error={errors.email} />
        <Input label="Temporary password" type="password" autoComplete="new-password" value={f.password} onChange={(e) => set({ password: e.target.value })} error={errors.password} hint="At least 8 characters." />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="new-role" className="text-label text-ink">Role</label>
          <MiniSelect id="new-role" value={f.role} onChange={(role) => set({ role })} options={ROLES} className="!h-12 !text-[16px]" />
          <p className="text-caption text-ink-muted">{ROLE_HELP[f.role]}</p>
        </div>
      </form>
    </Dialog>
  );
}

export default function Users() {
  const { user: me } = useAdmin();
  const q = useAsync(async () => listOf(await api.users(), "users"), []);
  const [creating, setCreating] = useState(false);
  const [confirm, setConfirm] = useState(null); // user about to be disabled
  const [busyId, setBusyId] = useState("");

  const rows = useMemo(() => (q.data || []).slice().sort((a, b) => (a.role === b.role ? String(a.email).localeCompare(String(b.email)) : ["admin", "staff", "customer"].indexOf(a.role) - ["admin", "staff", "customer"].indexOf(b.role))), [q.data]);

  const patch = async (u, change, okMsg) => {
    setBusyId(u.id);
    const prev = q.data;
    q.setData((d) => d.map((x) => (x.id === u.id ? { ...x, ...change } : x)));
    try {
      const res = await api.updateUser(u.id, change);
      const saved = res?.user || res;
      if (saved && saved.id === u.id) q.setData((d) => d.map((x) => (x.id === u.id ? { ...x, ...saved } : x)));
      if (okMsg) toast.success(okMsg);
    } catch (e) { q.setData(prev); toast.error(errMsg(e)); } finally { setBusyId(""); }
  };

  const columns = [
    { key: "who", header: "User", render: (u) => (<div className="min-w-0 max-w-[280px]"><p className="truncate font-semibold">{u.name || "—"}{u.id === me?.id && <Pill tone="accent" className="ml-2 align-middle">You</Pill>}</p><p className="truncate text-caption text-ink-muted">{u.email}</p></div>) },
    { key: "role", header: "Role", className: "w-44", render: (u) => (
      <span onClick={(e) => e.stopPropagation()}>
        <MiniSelect aria-label={`Role for ${u.email}`} value={u.role} disabled={u.id === me?.id || busyId === u.id} onChange={(role) => role !== u.role && patch(u, { role }, `${u.name || u.email} is now ${role}`)} options={ROLES} />
      </span>
    ) },
    { key: "status", header: "Status", render: (u) => (u.disabled ? <Pill tone="danger">Disabled</Pill> : u.emailVerified === false ? <Pill tone="warning">Unverified</Pill> : <Pill tone="success">Active</Pill>) },
    { key: "provider", header: "Sign-in", render: (u) => <span className="capitalize text-ink-muted">{u.provider || "password"}</span> },
    { key: "created", header: "Joined", render: (u) => <span className="text-ink-muted">{u.createdAt ? fmtDate(u.createdAt) : "—"}</span> },
    { key: "active", header: "Active", align: "right", render: (u) => (
      <span onClick={(e) => e.stopPropagation()} className="inline-flex">
        <Switch checked={!u.disabled} disabled={u.id === me?.id || busyId === u.id} aria-label={`${u.disabled ? "Enable" : "Disable"} ${u.email}`}
          onChange={(on) => (on ? patch(u, { disabled: false }, `${u.email} enabled`) : setConfirm(u))} />
      </span>
    ) },
  ];
  const mobileCard = (u) => (
    <div className="flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between gap-2"><div className="min-w-0"><p className="truncate text-body font-semibold">{u.name || u.email}{u.id === me?.id && " (you)"}</p><p className="truncate text-caption text-ink-muted">{u.email}</p></div>{u.disabled ? <Pill tone="danger">Disabled</Pill> : <Pill tone="success">Active</Pill>}</div>
      <div className="flex items-center gap-3">
        <MiniSelect aria-label={`Role for ${u.email}`} value={u.role} disabled={u.id === me?.id || busyId === u.id} onChange={(role) => role !== u.role && patch(u, { role }, `${u.name || u.email} is now ${role}`)} options={ROLES} />
        <Switch checked={!u.disabled} disabled={u.id === me?.id || busyId === u.id} aria-label={`${u.disabled ? "Enable" : "Disable"} ${u.email}`} onChange={(on) => (on ? patch(u, { disabled: false }, `${u.email} enabled`) : setConfirm(u))} />
      </div>
    </div>
  );

  return (
    <>
      <PageHeader title="Users" description="Everyone who has an account on your store: customers, staff and admins." actions={<Button icon={Plus} onClick={() => setCreating(true)}>Add user</Button>} />
      <Notice tone="info" className="mb-4" title="Roles">Admins manage everything. Staff manage products, orders, homepage and ads. Customers only shop. Disabled people can't sign in; their orders stay.</Notice>
      <Card bodyClassName="p-0">
        {q.loading && !q.data ? <TableSkeleton /> : q.error && !q.data ? <ErrorState error={q.error} onRetry={q.reload} title="Couldn't load users" /> : rows.length === 0 ? (
          <EmptyState icon={UserCircle} title="No users yet" description="Add a teammate to give them access." actionLabel="Add user" onAction={() => setCreating(true)} />
        ) : (
          <DataTable columns={columns} rows={rows} rowKey={(u) => u.id} mobileCard={mobileCard} />
        )}
      </Card>

      <CreateDialog open={creating} onClose={() => setCreating(false)} onCreated={(u) => { setCreating(false); if (u?.id) q.setData((d) => [...(d || []), u]); else q.reload(); }} />
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} size="sm" title="Disable this user?" description={confirm ? `${confirm.name || confirm.email} won't be able to sign in. You can enable them again any time.` : ""}
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Keep active</Button><Button variant="danger" onClick={() => { const u = confirm; setConfirm(null); patch(u, { disabled: true }, `${u.email} disabled`); }}>Disable</Button></>}>
        <p className="text-body text-ink">{confirm?.email}</p>
      </Dialog>
    </>
  );
}
