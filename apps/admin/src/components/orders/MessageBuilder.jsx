import { useEffect, useRef, useState } from "react";
import { Input, Switch } from "@looq-store/shared/ui";
import { Segmented } from "../common";
import {
  CHAT_PLACEHOLDERS, MESSAGE_PARTS, buildTemplate, lineFromPlain, lineToPlain, parseTemplate,
} from "../../lib/orderModes";
import TemplateField from "./TemplateField";

/**
 * The order message, made of plain choices: a first line, the details to include (each with the words shown before
 * it), and an optional last line. "Write it myself" is free text for owners who want full control.
 */
const STARTER = buildTemplate({
  opening: "Hi {{store_name}}, I would like to order.", closing: "",
  parts: MESSAGE_PARTS.map((p) => ({ key: p.key, on: true, before: p.before })),
});

export default function MessageBuilder({ value, onChange, storeName, collect, sample, error }) {
  // The fields keep exactly what the owner typed (trailing spaces included); the stored message is rebuilt from them.
  // Only a change that didn't come from these fields (load, discard, the free-text editor) re-reads the message.
  const emitted = useRef(value);
  const [local, setLocal] = useState(() => parseTemplate(value));
  useEffect(() => {
    if (value === emitted.current) return;
    emitted.current = value;
    setLocal(parseTemplate(value));
  }, [value]);
  const parsed = local;
  const [mode, setMode] = useState(parsed ? "simple" : "free");
  const simple = mode === "simple" && parsed;

  const update = (patch) => {
    const next = { ...parsed, ...patch };
    setLocal(next);
    const t = buildTemplate(next);
    emitted.current = t;
    onChange(t);
  };
  const setPart = (key, patch) => update({ parts: parsed.parts.map((p) => (p.key === key ? { ...p, ...patch } : p)) });

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-label font-semibold text-ink">Order message</h3>
        <Segmented label="How to edit the order message" value={simple ? "simple" : "free"} onChange={(m) => setMode(m)}
          options={[{ value: "simple", label: "Simple" }, { value: "free", label: "Write it myself" }]} />
      </div>
      <p className="text-caption text-ink-muted">This is the message your shopper sends you on WhatsApp or Telegram when they order.</p>

      {mode === "simple" && !parsed && (
        <p role="status" className="rounded-tile bg-tile px-3 py-2 text-caption text-ink">
          Your message was written by hand, so it can only be edited as text.{" "}
          <button type="button" className="font-medium underline underline-offset-2" onClick={() => onChange(STARTER)}>Start again with the simple version</button>
        </p>
      )}

      {simple ? (
        <>
          <Input label="First line" value={lineToPlain(parsed.opening, storeName)} maxLength={160}
            onChange={(e) => update({ opening: lineFromPlain(e.target.value, storeName) })}
            hint="Your store name stays up to date if you rename the store." />
          <div className="flex flex-col divide-y divide-border rounded-tile border border-border" role="group" aria-label="Details to include">
            <p className="px-3 py-2 text-caption font-medium text-ink-muted">Details to include</p>
            {parsed.parts.map((p) => {
              const def = MESSAGE_PARTS.find((d) => d.key === p.key);
              const off = def.field && collect?.[def.field] === "off";
              return (
                <div key={p.key} className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Switch checked={p.on && !off} disabled={off} onChange={(on) => setPart(p.key, { on })} aria-label={`Include ${def.label.toLowerCase()}`} />
                    <div className="min-w-0">
                      <p className="text-body text-ink">{def.label}</p>
                      <p className="truncate text-caption text-ink-muted">{off ? "Not asked: you switched this off above" : `e.g. ${String(sample?.[p.key] || "").split("\n")[0]}`}</p>
                    </div>
                  </div>
                  {p.on && !off && (
                    <label className="flex items-center gap-2 sm:w-52">
                      <span className="shrink-0 text-caption text-ink-muted">Shown as</span>
                      <input value={p.before} maxLength={40} onChange={(e) => setPart(p.key, { before: e.target.value })}
                        placeholder={p.key === "items" ? "(nothing)" : def.before}
                        aria-label={`Words before ${def.label.toLowerCase()}`}
                        className="h-9 min-w-0 flex-1 rounded-tile border border-border bg-surface px-2.5 text-label text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink" />
                    </label>
                  )}
                </div>
              );
            })}
          </div>
          <Input label="Last line (optional)" value={lineToPlain(parsed.closing, storeName)} maxLength={160} placeholder="Thank you!"
            onChange={(e) => update({ closing: lineFromPlain(e.target.value, storeName) })} />
          {error && <p role="alert" className="text-caption text-danger">{error}</p>}
        </>
      ) : (
        <TemplateField label="Message" value={value} onChange={onChange} placeholders={CHAT_PLACEHOLDERS} rows={9} maxLength={1500} error={error} />
      )}
    </div>
  );
}
