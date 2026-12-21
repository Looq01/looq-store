import { useLayoutEffect, useRef, useState } from "react";
import { ArrowCounterClockwise, Link as LinkIcon, ListBullets, TextB, TextHOne, TextItalic } from "@phosphor-icons/react";
import { DEFAULT_PAGES, STORE_PAGE_KEYS, STORE_PAGE_TITLES } from "@looq-store/shared";
import { Button, IconButton, Textarea, toast } from "@looq-store/shared/ui";
import MarkdownPreview, { PAGE_PLACEHOLDERS, pagePlaceholderValues, resolvePlaceholders } from "../../lib/markdown";
import { useStorefrontUrl } from "../../lib/util";
import { Card, MiniSelect, Notice, Pill, Tabs } from "../common";

export const PAGE_MAX = 20000;
export const pageValue = (draft, key) => draft.pages[key] ?? DEFAULT_PAGES[key];

/* ---- toolbar text transforms: (value, start, end) -> { value, start, end } ---- */
const wrap = (prefix, suffix, fallback) => (v, s, e) => {
  const sel = v.slice(s, e) || fallback;
  const already = v.slice(s - prefix.length, s) === prefix && v.slice(e, e + suffix.length) === suffix && s !== e;
  if (already) return { value: v.slice(0, s - prefix.length) + sel + v.slice(e + suffix.length), start: s - prefix.length, end: e - prefix.length };
  return { value: v.slice(0, s) + prefix + sel + suffix + v.slice(e), start: s + prefix.length, end: s + prefix.length + sel.length };
};
const linePrefix = (prefix, matcher) => (v, s, e) => {
  const from = v.lastIndexOf("\n", s - 1) + 1;
  const nl = v.indexOf("\n", e);
  const to = nl === -1 ? v.length : nl;
  const lines = v.slice(from, to).split("\n");
  const all = lines.every((l) => matcher.test(l));
  const next = lines.map((l) => (all ? l.replace(matcher, "") : `${prefix}${l.replace(matcher, "")}`)).join("\n");
  return { value: v.slice(0, from) + next + v.slice(to), start: from, end: from + next.length };
};
const heading = linePrefix("## ", /^#{1,6}\s+/);
const bullets = linePrefix("- ", /^\s*[-*]\s+/);
const link = (v, s, e) => {
  const text = v.slice(s, e) || "link text";
  const url = "https://";
  const ins = `[${text}](${url})`;
  const urlStart = s + text.length + 3;
  return { value: v.slice(0, s) + ins + v.slice(e), start: urlStart, end: urlStart + url.length };
};
const insert = (txt) => (v, s, e) => ({ value: v.slice(0, s) + txt + v.slice(e), start: s + txt.length, end: s + txt.length });

export default function PagesTab({ draft, setIn }) {
  const [siteUrl] = useStorefrontUrl();
  const [active, setActive] = useState("terms");
  const ref = useRef(null);
  const pending = useRef(null);
  const value = pageValue(draft, active);
  const custom = draft.pages[active] !== undefined && draft.pages[active] !== DEFAULT_PAGES[active];
  const setValue = (text) => setIn("pages", { [active]: text });

  useLayoutEffect(() => {
    if (pending.current && ref.current) {
      ref.current.focus();
      ref.current.setSelectionRange(pending.current[0], pending.current[1]);
      pending.current = null;
    }
  }, [value]);

  const apply = (fn) => {
    const el = ref.current;
    if (!el) return;
    const r = fn(el.value, el.selectionStart, el.selectionEnd);
    if (r.value.length > PAGE_MAX) { toast.error(`Pages are limited to ${PAGE_MAX.toLocaleString("en-IN")} characters.`); return; }
    pending.current = [r.start, r.end];
    setValue(r.value);
  };

  const resolved = resolvePlaceholders(value, pagePlaceholderValues(draft, siteUrl || "https://yourstore.example"));

  return (
    <div className="flex flex-col gap-6">
      <Notice tone="warning" title="Templates are placeholders, not legal advice">
        The default pages are starting text only. You are responsible for reviewing them (with a lawyer where needed) and making sure they match how your business really works.
      </Notice>

      <Card bodyClassName="p-0">
        <div className="px-3 pt-1">
          <Tabs label="Store pages" layoutId="pages-tabs" value={active} onChange={setActive} tabs={STORE_PAGE_KEYS.map((k) => ({ id: k, label: STORE_PAGE_TITLES[k] }))} />
        </div>
        <div className="grid gap-5 p-4 lg:grid-cols-2 lg:p-5" role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`}>
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Formatting">
              <IconButton icon={TextB} label="Bold" size="sm" onClick={() => apply(wrap("**", "**", "bold text"))} />
              <IconButton icon={TextItalic} label="Italic" size="sm" onClick={() => apply(wrap("*", "*", "italic text"))} />
              <IconButton icon={TextHOne} label="Heading" size="sm" onClick={() => apply(heading)} />
              <IconButton icon={ListBullets} label="List" size="sm" onClick={() => apply(bullets)} />
              <IconButton icon={LinkIcon} label="Link" size="sm" onClick={() => apply(link)} />
              <MiniSelect
                aria-label="Insert placeholder"
                value=""
                onChange={(k) => k && apply(insert(`{{${k}}}`))}
                options={[{ value: "", label: "Insert placeholder" }, ...PAGE_PLACEHOLDERS.map((p) => ({ value: p.key, label: `{{${p.key}}}` }))]}
                className="!w-auto min-w-[10.5rem]"
              />
              <Button size="sm" variant="ghost" icon={ArrowCounterClockwise} disabled={!custom} disabledReason="This page already uses the template" onClick={() => setIn("pages", { [active]: undefined })}>Reset to template</Button>
            </div>
            <Textarea
              ref={ref}
              aria-label={`${STORE_PAGE_TITLES[active]} (Markdown)`}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              rows={14}
              maxRows={22}
              maxLength={PAGE_MAX}
              spellCheck
              className="font-mono"
              hint={custom ? "Your own text. Leave it empty to use the template again." : "Using the template. Edit it to make it yours."}
            />
            <p className="text-caption text-ink-muted">Placeholders like <code>{"{{store_name}}"}</code> are filled in with your details when the page is shown.</p>
          </div>

          <div className="min-w-0">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-label font-semibold text-ink">Preview</h3>
              <Pill tone={custom ? "accent" : "neutral"}>{custom ? "Custom" : "Template"}</Pill>
            </div>
            <div className="max-h-[36rem] overflow-y-auto rounded-card border border-border bg-surface p-4">
              <MarkdownPreview source={resolved} />
            </div>
          </div>
        </div>
      </Card>

      <Card title="Powered by looq" description="A small badge in your storefront footer.">
        <p className="text-body text-ink">Powered by looq badge is always shown on your store.</p>
        <p className="mt-1 text-caption text-ink-muted">
          {draft.whiteLabel ? "White label is on for your store (set by looq)." : "A paid option to remove it may come later."} This is controlled by looq and can't be changed here.
        </p>
      </Card>
    </div>
  );
}
