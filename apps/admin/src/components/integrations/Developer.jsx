import { useState } from "react";
import { Key, Lock, Plus, Robot, WebhooksLogo } from "@phosphor-icons/react";
import { Button, Input, toast } from "@looq-store/shared/ui";
import { api, listOf } from "../../lib/api";
import { useBilling } from "../../lib/billing";
import { errMsg, fmtDateTime, isHttpsUrl, useAsync } from "../../lib/util";
import { Card, ErrorState, Notice, Pill } from "../common";
import { ConfirmButton, OneTimeSecret } from "./Parts";

const secretOf = (r) => r?.key || r?.secret || r?.token || r?.apiKey || "";

function RelayCard() {
  const q = useAsync(() => api.relay(), []);
  const [url, setUrl] = useState(null);
  const [busy, setBusy] = useState("");
  const [fresh, setFresh] = useState("");
  const r = q.data;
  const value = url ?? r?.webhookUrl ?? "";
  const bad = value && !isHttpsUrl(value);
  const dirty = url !== null && url !== (r?.webhookUrl ?? "");

  const save = async () => {
    setBusy("save");
    try { await api.saveRelay({ webhookUrl: value.trim() }); setUrl(null); q.reload(); toast.success("Relay settings saved"); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };
  const rotate = async () => {
    setBusy("key");
    try {
      const res = await api.rotateRelayKey();
      const k = secretOf(res);
      if (!k) throw new Error("The server didn't return a key.");
      setFresh(k); q.reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };

  return (
    <Card title="Relay" description="Lets your own bots and automations send commands to your store through the Telegram relay." action={r ? <Pill tone={r.hasKey ? "success" : "neutral"}>{r.hasKey ? "Key active" : "No key"}</Pill> : null}>
      {q.error && !r ? <ErrorState error={q.error} onRetry={q.reload} title="Couldn't load relay settings" /> : !r ? <div role="status" aria-label="Loading" className="h-20 animate-pulse rounded-card bg-tile" /> : (
        <div className="flex flex-col gap-5">
          {fresh && <OneTimeSecret title="Your new relay key" value={fresh} onDone={() => setFresh("")} />}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Input label="Relay reply URL" type="url" inputMode="url" placeholder="https://example.com/looq-relay" value={value} onChange={(e) => setUrl(e.target.value)} error={bad ? "Must be an https address" : undefined} hint="Optional. Where replies are posted." className="flex-1" />
            <Button disabled={!dirty || !!bad} loading={busy === "save"} onClick={save}>Save</Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border p-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-label font-semibold text-ink"><Key size={16} aria-hidden="true" /> Relay key</p>
              <p className="text-caption text-ink-muted">{r.hasKey ? <>Ends in <span className="font-mono">{r.keyHint || "••••"}</span>. Sent as the <code>X-Relay-Key</code> header.</> : "No key yet. Create one to start."}</p>
            </div>
            {r.hasKey ? <ConfirmButton label="Rotate key" confirmLabel="Yes, rotate (old key stops)" busy={busy === "key"} onConfirm={rotate} /> : <Button size="sm" variant="secondary" loading={busy === "key"} onClick={rotate}>Create key</Button>}
          </div>
        </div>
      )}
    </Card>
  );
}

function WebhooksCard() {
  const q = useAsync(() => api.webhooks(), []);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState("");
  const [fresh, setFresh] = useState(null);
  const list = listOf(q.data, "items", "webhooks");
  const bad = url && !isHttpsUrl(url);

  const add = async () => {
    setBusy("add");
    try {
      const res = await api.createWebhook({ url: url.trim() });
      setUrl("");
      const s = secretOf(res) || res?.signingSecret || res?.webhook?.secret || "";
      if (s) setFresh({ url: res?.url || res?.webhook?.url || url, secret: s });
      q.reload();
      toast.success("Webhook added");
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };
  const remove = async (id) => {
    setBusy(`del-${id}`);
    try { await api.deleteWebhook(id); q.reload(); toast.success("Webhook deleted"); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };

  return (
    <Card title="Outbound webhooks" description="We send a signed JSON message to your address when things happen in your store (for example a new order).">
      <div className="flex flex-col gap-5">
        {fresh && <OneTimeSecret title={`Signing secret for ${fresh.url}`} value={fresh.secret} onDone={() => setFresh(null)} note="Use it to verify the signature on each delivery. It is shown only once." />}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Input label="Endpoint URL" type="url" inputMode="url" placeholder="https://example.com/hooks/looq" value={url} onChange={(e) => setUrl(e.target.value)} error={bad ? "Must be an https address" : undefined} className="flex-1" />
          <Button icon={Plus} disabled={!url || !!bad} loading={busy === "add"} onClick={add}>Add webhook</Button>
        </div>
        {q.error && !q.data ? <ErrorState error={q.error} onRetry={q.reload} title="Couldn't load webhooks" /> : list.length === 0 ? (
          <p className="text-body text-ink-muted">{q.loading ? "Loading…" : "No webhooks yet."}</p>
        ) : (
          <ul className="divide-y divide-border/70 rounded-card border border-border">
            {list.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 break-all text-body font-medium text-ink"><WebhooksLogo size={16} className="shrink-0 text-ink-muted" aria-hidden="true" />{w.url}</p>
                  <p className="text-caption text-ink-muted">{[w.createdAt && `Added ${fmtDateTime(w.createdAt)}`, w.secretHint && `secret ends ${w.secretHint}`, Array.isArray(w.events) && w.events.length ? w.events.join(", ") : ""].filter(Boolean).join(" · ")}</p>
                </div>
                <ConfirmButton label="Delete" busy={busy === `del-${w.id}`} onConfirm={() => remove(w.id)} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

function McpCard() {
  const q = useAsync(() => api.mcpKeys(), []);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState("");
  const [fresh, setFresh] = useState(null);
  const locked = q.error?.code === "mcp_disabled" || (q.error?.status === 403 && /mcp/i.test(`${q.error?.code} ${q.error?.message}`));
  const list = listOf(q.data, "items", "keys");

  const create = async () => {
    setBusy("add");
    try {
      const res = await api.createMcpKey({ name: name.trim() });
      const k = secretOf(res);
      if (!k) throw new Error("The server didn't return a key.");
      setFresh({ name: name.trim(), key: k }); setName(""); q.reload();
    } catch (e) {
      if (e.code === "mcp_disabled") q.reload(); else toast.error(errMsg(e));
    } finally { setBusy(""); }
  };
  const remove = async (id) => {
    setBusy(`del-${id}`);
    try { await api.deleteMcpKey(id); q.reload(); toast.success("Key revoked"); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };

  return (
    <Card title="MCP keys" description="Let AI tools such as Claude work with your store through the Model Context Protocol." action={locked ? <Pill tone="neutral"><Lock size={12} aria-hidden="true" /> Paid feature</Pill> : null}>
      {locked ? (
        <Notice tone="info" title="MCP is a paid feature (coming soon)">
          It isn't part of your plan yet. When it launches you will create keys here.
        </Notice>
      ) : q.error && !q.data ? <ErrorState error={q.error} onRetry={q.reload} title="Couldn't load MCP keys" /> : (
        <div className="flex flex-col gap-5">
          {fresh && <OneTimeSecret title={`New MCP key${fresh.name ? `: ${fresh.name}` : ""}`} value={fresh.key} onDone={() => setFresh(null)} />}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Input label="Key name" placeholder="For example: Claude Desktop" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className="flex-1" />
            <Button icon={Robot} disabled={!name.trim()} loading={busy === "add"} onClick={create}>Create key</Button>
          </div>
          {list.length === 0 ? <p className="text-body text-ink-muted">{q.loading ? "Loading…" : "No keys yet."}</p> : (
            <ul className="divide-y divide-border/70 rounded-card border border-border">
              {list.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-medium text-ink">{k.name || "Unnamed key"}{k.hint || k.keyHint ? <span className="ml-2 font-mono text-caption font-normal text-ink-muted">…{k.hint || k.keyHint}</span> : null}</p>
                    <p className="text-caption text-ink-muted">{[k.createdAt && `Created ${fmtDateTime(k.createdAt)}`, k.lastUsedAt && `last used ${fmtDateTime(k.lastUsedAt)}`].filter(Boolean).join(" · ")}</p>
                  </div>
                  <ConfirmButton label="Revoke" confirmLabel="Yes, revoke" busy={busy === `del-${k.id}`} onConfirm={() => remove(k.id)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}

export default function Developer() {
  const { billing } = useBilling();
  const hosted = !!billing?.enabled || (typeof location !== "undefined" && location.hostname.endsWith(`.${import.meta.env.VITE_PLATFORM_DOMAIN || "looqstore.com"}`));
  const body = (
    <>
      <RelayCard />
      <WebhooksCard />
      <McpCard />
    </>
  );
  // hosted owners rarely need this: keep it folded away so the page stays about their shop
  if (hosted) {
    return (
      <details className="group">
        <summary className="cursor-pointer text-title text-ink">Developer <span className="text-label font-normal text-ink-muted">· only if you connect your own tools</span></summary>
        <div className="mt-4 flex flex-col gap-6">{body}</div>
      </details>
    );
  }
  return (
    <section aria-labelledby="dev-h" className="flex flex-col gap-6">
      <div>
        <h2 id="dev-h" className="text-title text-ink">Developer</h2>
        <p className="mt-0.5 text-label text-ink-muted">For people who connect their own tools. You can ignore this section.</p>
      </div>
      {body}
    </section>
  );
}
