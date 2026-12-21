import { useEffect, useMemo, useState } from "react";
import { GoogleLogo, ShieldCheck } from "@phosphor-icons/react";
import { Button, Input, SkeletonBlock, Switch, toast } from "@looq-store/shared/ui";
import { api, apiOrigin } from "../../lib/api";
import { errMsg, stable, useAsync, useUnsavedGuard } from "../../lib/util";
import { Card, CopyButton, ErrorState, Notice, PageHeader, Pill } from "../../components/common";

const norm = (c) => ({
  allowSignups: !!c?.allowSignups,
  requireEmailVerification: !!c?.requireEmailVerification,
  google: { enabled: !!c?.google?.enabled, clientId: c?.google?.clientId || "", hasSecret: !!c?.google?.hasSecret },
});

export default function AuthSettings() {
  const q = useAsync(async () => { const r = await api.adminAuth(); return r?.config || r; }, []);
  const [form, setForm] = useState(null);
  const [base, setBase] = useState("");
  const [secret, setSecret] = useState("");
  const [replacing, setReplacing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [okFlag, setOkFlag] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (q.data && !form) { const n = norm(q.data); setForm(n); setBase(stable(n)); }
  }, [q.data, form]);

  const dirty = !!form && (stable(form) !== base || secret !== "");
  useUnsavedGuard(dirty);

  const redirectUri = `${apiOrigin()}/api/auth/google/callback`;
  const errors = useMemo(() => {
    const e = {};
    if (form?.google.enabled) {
      if (!form.google.clientId.trim()) e.clientId = "Paste the OAuth client ID from Google Cloud.";
      if (!form.google.hasSecret && !secret.trim()) e.secret = "Paste the client secret (it's stored on the server and never shown again).";
    }
    return e;
  }, [form, secret]);

  if (q.error && !form) return (<><PageHeader title="Sign-in & accounts" /><Card><ErrorState error={q.error} onRetry={q.reload} title="Couldn't load sign-in settings" /></Card></>);
  if (!form) return <div role="status" aria-label="Loading" className="flex flex-col gap-4"><SkeletonBlock className="h-9 w-64" rounded="rounded-pill" /><SkeletonBlock className="h-40 w-full" rounded="rounded-card" /><SkeletonBlock className="h-64 w-full" rounded="rounded-card" /></div>;

  const setG = (patch) => setForm((f) => ({ ...f, google: { ...f.google, ...patch } }));

  const save = async () => {
    setTouched(true);
    if (Object.keys(errors).length) { toast.error("Please fix the highlighted fields first."); return; }
    setSaving(true);
    try {
      const body = { allowSignups: form.allowSignups, requireEmailVerification: form.requireEmailVerification, google: { enabled: form.google.enabled, clientId: form.google.clientId.trim() } };
      if (secret.trim()) body.google.clientSecret = secret.trim();
      const res = await api.saveAdminAuth(body);
      const cfg = res?.config || res;
      const n = cfg && cfg.google ? norm(cfg) : { ...form, google: { ...form.google, hasSecret: form.google.hasSecret || !!secret.trim() } };
      setForm(n); setBase(stable(n)); setSecret(""); setReplacing(false); setTouched(false); setOkFlag(true);
      toast.success("Sign-in settings saved");
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };

  const showSecretInput = !form.google.hasSecret || replacing;
  return (
    <>
      <PageHeader title="Sign-in & accounts" description="How shoppers and your team sign in. Customers and admins use the same login; roles decide what each person can do." />

      <div className="sticky top-16 z-20 -mx-4 mb-5 border-b border-border bg-surface/90 px-4 py-2.5 backdrop-blur lg:-mx-8 lg:px-8">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-label text-ink-muted" aria-live="polite">
            <span className={`h-2 w-2 rounded-full ${dirty ? "bg-warning" : "bg-success"}`} aria-hidden="true" />{dirty ? "Unsaved changes" : "All changes saved"}
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" disabled={!dirty || saving} onClick={() => { setForm(JSON.parse(base)); setSecret(""); setReplacing(false); setTouched(false); }}>Discard</Button>
            <Button loading={saving} success={okFlag} onSuccessDone={() => setOkFlag(false)} disabled={!dirty} onClick={save}>Save changes</Button>
          </div>
        </div>
      </div>

      <div className="flex max-w-3xl flex-col gap-6">
        <Card title="Accounts" description="Rules for creating an account on your store.">
          <div className="flex flex-col gap-5">
            <Switch label="Allow sign-ups" description="Shoppers can create their own account. Off = only you can add people (Settings → Users); guest checkout still works." checked={form.allowSignups} onChange={(allowSignups) => setForm((f) => ({ ...f, allowSignups }))} />
            <Switch label="Require email verification" description="New accounts must click a link in an email before they can sign in. Make sure your server can send mail." checked={form.requireEmailVerification} onChange={(requireEmailVerification) => setForm((f) => ({ ...f, requireEmailVerification }))} />
          </div>
        </Card>

        <Card title="Google sign-in" description="Let people continue with their Google account." action={form.google.enabled ? <Pill tone="success">On</Pill> : <Pill>Off</Pill>}>
          <div className="flex flex-col gap-5">
            <Switch label="Enable “Continue with Google”" checked={form.google.enabled} onChange={(enabled) => setG({ enabled })} />
            {form.google.enabled && (
              <>
                <Notice tone="info" title="One-time setup in Google Cloud">
                  Create an OAuth client (type “Web application”) in <strong>Google Cloud Console → APIs &amp; Services → Credentials</strong>, then add this exact address under <strong>Authorised redirect URIs</strong>:
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <code className="min-w-0 break-all rounded bg-surface px-2 py-1 font-mono text-[12.5px] text-ink">{redirectUri}</code>
                    <CopyButton text={redirectUri} label="Copy" />
                  </div>
                </Notice>
                <Input label="Client ID" placeholder="1234567890-abc.apps.googleusercontent.com" spellCheck={false} autoComplete="off" value={form.google.clientId} onChange={(e) => setG({ clientId: e.target.value })} error={touched ? errors.clientId : undefined} prefix={<GoogleLogo size={18} aria-hidden="true" />} />
                {showSecretInput ? (
                  <Input label="Client secret" type="password" autoComplete="new-password" spellCheck={false} placeholder="GOCSPX-…" value={secret} onChange={(e) => setSecret(e.target.value)} error={touched ? errors.secret : undefined}
                    hint={replacing ? "Leave empty to keep the current secret." : "Write-only: stored on the server and never shown again."} />
                ) : (
                  <div className="flex flex-wrap items-center gap-3 rounded-card border border-border px-4 py-3">
                    <ShieldCheck size={20} weight="fill" className="text-success" aria-hidden="true" />
                    <div className="min-w-0 flex-1"><p className="text-body font-semibold text-ink">Client secret is set</p><p className="text-caption text-ink-muted">It can't be read back — only replaced.</p></div>
                    <Button size="sm" variant="secondary" onClick={() => setReplacing(true)}>Replace secret</Button>
                  </div>
                )}
              </>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
