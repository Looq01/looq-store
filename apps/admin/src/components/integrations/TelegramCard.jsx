import { useEffect, useRef, useState } from "react";
import { ArrowSquareOut, PaperPlaneTilt, TelegramLogo } from "@phosphor-icons/react";
import { Button, Switch, toast } from "@looq-store/shared/ui";
import { api } from "../../lib/api";
import { useBilling } from "../../lib/billing";
import { errMsg, fmtClock, fmtDateTime, stable, useAsync, useCountdown } from "../../lib/util";
import { Card, CopyButton, ErrorState, MiniSelect, Notice, Pill } from "../common";
import { ConfirmButton, QrCode } from "./Parts";

const DEFAULT_STEPS = [
  "Open Telegram, chat with @BotFather and send /newbot. Copy the bot token it gives you.",
  "Ask whoever runs your looq server to set TELEGRAM_BOT_TOKEN (and the webhook secret) in the server settings, then restart it.",
  "Come back to this page and reload. The Connect button appears here.",
];

const PREF_ROWS = [
  ["newOrder", "New order", "When a shopper places an order."],
  ["orderStatus", "Order status change", "When an order moves to a new status."],
  ["payment", "Payment received", "When an order is marked paid."],
  ["lowStock", "Low stock", "When a product is about to run out."],
  ["syncFailed", "Sync failed", "When reading your Google Sheet fails."],
];
const HOURS = Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: `${String(h).padStart(2, "0")}:00` }));
/** Only link to Telegram's own hosts. */
const tgLink = (u) => { try { const x = new URL(u); return x.protocol === "https:" && ["t.me", "telegram.me"].includes(x.hostname) ? x.toString() : ""; } catch { return ""; } };

export default function TelegramCard() {
  const { billing } = useBilling();
  // hosted service (billed shops, and the free demo on the platform domain): owners never touch a server
  const platformDomain = import.meta.env.VITE_PLATFORM_DOMAIN || "looqstore.com";
  const hosted = !!billing?.enabled || (typeof location !== "undefined" && location.hostname.endsWith(`.${platformDomain}`));
  const q = useAsync(() => api.telegram(), []);
  const st = q.data;
  const [prefs, setPrefs] = useState(null);
  const [basePrefs, setBasePrefs] = useState("");
  const [link, setLink] = useState(null);
  const [busy, setBusy] = useState("");
  const until = link ? Date.parse(link.expiresAt) : 0;
  const left = useCountdown(until);
  const connected = !!st?.mine?.connected;
  const setData = q.setData;

  useEffect(() => {
    if (st?.mine?.prefs && !prefs) { setPrefs(st.mine.prefs); setBasePrefs(stable(st.mine.prefs)); }
  }, [st, prefs]);

  // while a link is showing, poll until the bot reports the connection
  const linkRef = useRef(link);
  linkRef.current = link;
  const expired = !!link && until > 0 && left === 0;
  useEffect(() => {
    if (!link || connected || expired) return undefined;
    const t = setInterval(() => {
      api.telegram().then((s) => {
        if (s?.mine?.connected && linkRef.current) {
          setData(s); setPrefs(s.mine.prefs); setBasePrefs(stable(s.mine.prefs)); setLink(null);
          toast.success("Telegram connected");
        }
      }).catch(() => {});
    }, 3000);
    return () => clearInterval(t);
  }, [link, connected, expired, setData]);
  useEffect(() => { if (link && connected) setLink(null); }, [link, connected]);

  const run = async (key, fn) => {
    setBusy(key);
    try { await fn(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };

  const connect = () => run("link", async () => {
    const l = await api.telegramLink();
    if (!tgLink(l?.deepLink)) throw new Error("The server returned an unexpected link.");
    setLink(l);
  });
  const savePrefs = () => run("prefs", async () => {
    await api.telegramPrefs(prefs);
    setBasePrefs(stable(prefs));
    toast.success("Notification settings saved");
    q.reload();
  });
  const test = () => run("test", async () => { await api.telegramTest(); toast.success("Test message sent. Check Telegram."); });
  const disconnect = () => run("off", async () => {
    await api.telegramDisconnect();
    setLink(null); setPrefs(null);
    toast.success("Telegram disconnected");
    q.reload();
  });

  const header = { title: "Telegram", description: "Get shop alerts in Telegram: new orders, payments, low stock and a daily summary." };
  if (q.loading && !st) return <Card {...header}><div role="status" aria-label="Loading" className="h-24 animate-pulse rounded-card bg-tile" /></Card>;
  if (q.error && !st) return <Card {...header}><ErrorState error={q.error} onRetry={q.reload} title="Couldn't load Telegram" /></Card>;

  if (!st?.configured && hosted) {
    // on the hosted service the platform runs the bot: owners have nothing to install or restart
    return <Card {...header} action={<Pill>Coming soon</Pill>}><Notice tone="info" title="Telegram connection is coming soon on hosted shops">We'll let you know here as soon as you can connect your Telegram account.</Notice></Card>;
  }
  if (!st?.configured) {
    const steps = [st?.setupSteps, st?.steps, st?.setup].find((x) => Array.isArray(x) && x.length) || DEFAULT_STEPS;
    return (
      <Card {...header} action={<Pill>Not set up</Pill>}>
        <Notice tone="info" title="Telegram isn't set up on this server yet">
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-ink [overflow-wrap:anywhere]">
            {steps.map((s, i) => <li key={i}>{String(s)}</li>)}
          </ol>
        </Notice>
        <div className="mt-4"><Button variant="secondary" onClick={q.reload}>Check again</Button></div>
      </Card>
    );
  }

  const deep = link ? tgLink(link.deepLink) : "";
  const dirty = !!prefs && stable(prefs) !== basePrefs;
  const setPref = (patch) => setPrefs((p) => ({ ...p, ...patch }));

  return (
    <Card {...header} action={<Pill tone={connected ? "success" : "neutral"}>{connected ? "Connected" : "Not connected"}</Pill>}>
      <div className="flex flex-col gap-6">
        {!connected && (
          <div className="flex flex-col gap-4">
            {!link ? (
              <div className="flex flex-wrap items-center gap-3">
                <Button icon={TelegramLogo} loading={busy === "link"} onClick={connect}>Connect Telegram</Button>
                <p className="text-caption text-ink-muted">Connects your own admin account{st.botUsername ? <> to <span className="font-mono">@{st.botUsername}</span></> : ""}. Each admin connects separately.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4 rounded-card border border-border p-4 sm:flex-row sm:items-center">
                <QrCode text={link.deepLink} label="QR code for the Telegram link" />
                <div className="flex min-w-0 flex-col gap-3">
                  <p className="text-body text-ink">Scan the code with your phone, or open the link on this computer, then press <span className="font-semibold">Start</span> in Telegram.</p>
                  <code className="block break-all rounded-tile bg-tile px-3 py-2 font-mono text-[12.5px] text-ink">{link.deepLink}</code>
                  <div className="flex flex-wrap items-center gap-2">
                    <CopyButton text={link.deepLink} label="Copy link" />
                    {deep && <a href={deep} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-pill bg-ink px-4 text-label text-bg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">Open Telegram <ArrowSquareOut size={14} aria-hidden="true" /></a>}
                    <Button size="sm" variant="ghost" onClick={() => setLink(null)}>Cancel</Button>
                  </div>
                  <p className="text-caption text-ink-muted" aria-live="polite">{left > 0 ? `Waiting for you to press Start. This link works for ${fmtClock(left)}.` : "This link has expired. Create a new one."}</p>
                  {left === 0 && <Button size="sm" variant="secondary" loading={busy === "link"} onClick={connect}>New link</Button>}
                </div>
              </div>
            )}
          </div>
        )}

        {connected && prefs && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-body text-ink">Signed in as <span className="font-semibold">{st.mine.username ? `@${st.mine.username}` : "your Telegram account"}</span>.</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" icon={PaperPlaneTilt} loading={busy === "test"} onClick={test}>Send test message</Button>
                <ConfirmButton label="Disconnect" confirmLabel="Yes, disconnect" busy={busy === "off"} onConfirm={disconnect} />
              </div>
            </div>
            <div>
              <h3 className="mb-1 text-label font-semibold text-ink">Notify me about</h3>
              <ul className="divide-y divide-border/70">
                {PREF_ROWS.map(([k, label, desc]) => (
                  <li key={k} className="py-3"><Switch label={label} description={desc} checked={!!prefs[k]} onChange={(v) => setPref({ [k]: v })} /></li>
                ))}
                <li className="py-3">
                  <Switch label="Daily summary" description="One message a day with orders and revenue. Time is India Standard Time." checked={!!prefs.dailySummary?.enabled} onChange={(v) => setPref({ dailySummary: { hour: 20, ...prefs.dailySummary, enabled: v } })} />
                  {prefs.dailySummary?.enabled && (
                    <div className="mt-3 flex items-center gap-2">
                      <label htmlFor="tg-hour" className="text-label text-ink">Send at</label>
                      <MiniSelect id="tg-hour" value={String(prefs.dailySummary.hour ?? 20)} onChange={(h) => setPref({ dailySummary: { ...prefs.dailySummary, hour: Number(h) } })} options={HOURS} className="!w-auto min-w-[6.5rem]" />
                      <span className="text-caption text-ink-muted">IST</span>
                    </div>
                  )}
                </li>
              </ul>
              <div className="mt-3 flex justify-end gap-2">
                <Button variant="ghost" disabled={!dirty || busy === "prefs"} onClick={() => setPrefs(JSON.parse(basePrefs))}>Discard</Button>
                <Button loading={busy === "prefs"} disabled={!dirty} onClick={savePrefs}>Save notifications</Button>
              </div>
            </div>
          </>
        )}

        {(st.connections || []).length > 0 && (
          <div>
            <h3 className="mb-2 text-label font-semibold text-ink">Connected admins</h3>
            <ul className="divide-y divide-border/70 rounded-card border border-border">
              {(st.connections || []).map((c) => (
                <li key={c.userId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-body">
                  <span className="min-w-0 truncate font-medium text-ink">{c.name}{c.username ? <span className="font-normal text-ink-muted"> · @{c.username}</span> : null}</span>
                  <span className="text-caption text-ink-muted">since {fmtDateTime(c.connectedAt)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Card>
  );
}
