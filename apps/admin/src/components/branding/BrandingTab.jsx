import { motion, AnimatePresence } from "motion/react";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { Input } from "@looq-store/shared/ui";
import { ACCENT_PALETTE, FONT_PAIRS, MIN_ACCENT_CONTRAST, THEME_BACKGROUNDS, THEME_CORNERS, THEME_PRESETS } from "../../lib/storefront";
import { contrastWithWhite, isHex, isHttpUrl, isHttpsUrl } from "../../lib/util";
import { Card } from "../common";
import { ContactFields, LogoField, SocialFields, TabIconField } from "../StorefrontFields";
import { PreviewLayout } from "../LivePreview";

/** Live WCAG badge: white text on the accent colour must reach 4.5:1 (the server enforces the same rule). */
export function ContrastBadge({ accent }) {
  const ratio = contrastWithWhite(accent);
  if (ratio === null) return null;
  const ok = ratio >= MIN_ACCENT_CONTRAST;
  return (
    <div role="status" className={`inline-flex items-center gap-2 rounded-pill px-3 py-1.5 text-label font-medium ${ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
      {ok ? <CheckCircle size={16} weight="fill" aria-hidden="true" /> : <WarningCircle size={16} weight="fill" aria-hidden="true" />}
      <span>White text: {ratio.toFixed(1)}:1</span>
      <span className="font-semibold">{ok ? "Passes WCAG AA" : "Too low (needs 4.5:1)"}</span>
    </div>
  );
}

/** All blocking problems on the Branding tab. */
export function brandingErrors(d) {
  const e = {};
  if (!d.storeName.trim()) e.storeName = "Give your store a name.";
  if (!isHex(d.accent)) e.accent = "Use a six digit hex like #d6001c.";
  else if (contrastWithWhite(d.accent) < MIN_ACCENT_CONTRAST) e.accent = "White text on this colour is hard to read. Pick a darker colour (contrast must be at least 4.5:1).";
  const okImg = (u) => isHttpsUrl(u) || /^data:image\/(png|svg\+xml)[;,]/i.test(u);
  if (d.faviconUrl && !okImg(d.faviconUrl)) e.faviconUrl = "Paste a full link starting with https://, or upload a PNG or SVG.";
  if (d.logoUrl && !okImg(d.logoUrl)) e.logoUrl = "Paste a full link starting with https://, or upload a PNG or SVG.";
  if (d.contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.contact.email.trim())) e.email = "That email doesn't look right.";
  Object.entries(d.social).forEach(([k, v]) => { if (v && !isHttpUrl(v)) e[`social.${k}`] = "Enter a full https:// address."; });
  return e;
}

const BG = Object.fromEntries(THEME_BACKGROUNDS.map((b) => [b.value, b.swatch]));
const FONT = Object.fromEntries(FONT_PAIRS.map((f) => [f.value, f.family]));
const RADIUS = Object.fromEntries(THEME_CORNERS.map((c) => [c.value, c.radius]));

/** A tiny shop card drawn in the preset's own colours, fonts and corners. */
function PresetSwatch({ p }) {
  const dark = p.theme.background === "night";
  const r = RADIUS[p.theme.corners];
  return (
    <span aria-hidden="true" className="flex w-full flex-col gap-1.5 overflow-hidden border border-border p-2" style={{ background: BG[p.theme.background], borderRadius: r }}>
      <span className="h-10 w-full" style={{ borderRadius: r, background: dark ? "#2a2a30" : "#e9e4dc" }} />
      <span className="truncate text-[13px] font-bold leading-4" style={{ fontFamily: FONT[p.theme.fontPair], color: dark ? "#f4f4f5" : "#111", textTransform: p.theme.fontPair === "bold" ? "uppercase" : "none" }}>New in</span>
      <span className="self-start whitespace-nowrap px-2 py-0.5 text-[10px] font-semibold text-white" style={{ background: p.accent, borderRadius: p.theme.corners === "sharp" ? r : 999 }}>Shop now</span>
    </span>
  );
}

function OptionCard({ selected, onClick, children, label }) {
  return (
    <button type="button" role="radio" aria-checked={selected} aria-label={label} onClick={onClick}
      className={`flex min-w-0 flex-1 flex-col gap-2 rounded-card border p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink ${selected ? "border-ink bg-tile" : "border-border bg-surface hover:bg-tile"}`}>
      {children}
    </button>
  );
}

export default function BrandingTab({ draft, set, setIn }) {
  const errors = brandingErrors(draft);
  const accent = (draft.accent || "").toLowerCase();
  return (
    <PreviewLayout previewProps={{ config: draft, defaultRoute: "/" }}>
      <div className="flex min-w-0 flex-col gap-6">
        <Card title="Identity" description="Your name, tagline and icons appear in the header, the browser tab and the footer.">
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Store name" value={draft.storeName} onChange={(e) => set({ storeName: e.target.value })} maxLength={60} error={errors.storeName} />
              <Input label="Tagline" value={draft.tagline} onChange={(e) => set({ tagline: e.target.value })} maxLength={120} />
            </div>
            <LogoField value={draft.logoUrl} onChange={(v) => set({ logoUrl: v })} />
            {errors.logoUrl && <p role="alert" className="text-caption text-danger">{errors.logoUrl}</p>}
            <TabIconField value={draft.faviconUrl} onChange={(v) => set({ faviconUrl: v })} storeName={draft.storeName} logoUrl={draft.logoUrl} accent={draft.accent} />
            {errors.faviconUrl && <p role="alert" className="text-caption text-danger">{errors.faviconUrl}</p>}
          </div>
        </Card>

        {/* only once the server stores these two fields (config.seo): an input that silently forgets would be worse than none */}
        {draft.seo && (
          <Card title="Google search result" description="The title and short description of your home page in search results. Leave a box empty and we write it from your shop name and categories.">
            <div className="flex flex-col gap-4">
              <Input label="Home page title" hint={`${(draft.seo.homeTitle || "").length} of 60 characters`} value={draft.seo.homeTitle || ""} onChange={(e) => setIn("seo", { homeTitle: e.target.value })} maxLength={60} />
              <Input label="Home page description" hint={`${(draft.seo.homeDescription || "").length} of 160 characters`} value={draft.seo.homeDescription || ""} onChange={(e) => setIn("seo", { homeDescription: e.target.value })} maxLength={160} />
            </div>
          </Card>
        )}

        <Card title="Ready-made looks" description="Pick a look for your whole shop in one tap. You can still change the colour, background, fonts and corners below.">
          <div role="radiogroup" aria-label="Ready-made looks" className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
            {THEME_PRESETS.map((p) => {
              const on = accent === p.accent && draft.theme.background === p.theme.background && draft.theme.fontPair === p.theme.fontPair && (draft.theme.corners || "soft") === p.theme.corners;
              return (
                <OptionCard key={p.id} label={`${p.label}: ${p.note}`} selected={on} onClick={() => set({ accent: p.accent, theme: { ...draft.theme, ...p.theme } })}>
                  <PresetSwatch p={p} />
                  <span className="text-label font-medium text-ink">{p.label}</span>
                  <span className="-mt-1.5 text-caption text-ink-muted">{p.note}</span>
                </OptionCard>
              );
            })}
          </div>
        </Card>

        <Card title="Accent colour" description="Used for buttons, badges and highlights. Pick one, or choose any colour. We check that text on it stays easy to read.">
          <div className="flex flex-col gap-4">
            <div role="radiogroup" aria-label="Accent palette" className="flex flex-wrap gap-2.5">
              {ACCENT_PALETTE.map((c) => (
                <button key={c.value} type="button" role="radio" aria-checked={accent === c.value} aria-label={`${c.label} ${c.value}`} title={c.label} onClick={() => set({ accent: c.value })}
                  style={{ background: c.value }}
                  className={`h-10 w-10 rounded-full border-2 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 ${accent === c.value ? "border-ink ring-2 ring-ink ring-offset-2" : "border-surface shadow-[0_0_0_1px_var(--ls-border)]"}`} />
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-label text-ink">Custom</span>
                <input type="color" aria-label="Custom accent colour" value={isHex(draft.accent) ? draft.accent : "#d6001c"} onChange={(e) => set({ accent: e.target.value })} className="h-12 w-16 cursor-pointer rounded-tile border border-border bg-surface p-1" />
              </label>
              <Input label="Colour code" value={draft.accent} onChange={(e) => set({ accent: e.target.value.trim() })} maxLength={7} className="max-w-[10rem]" error={!isHex(draft.accent) ? "Use a colour code like #d6001c" : undefined} />
              <div className="flex flex-col gap-1.5 pb-0.5">
                <ContrastBadge accent={draft.accent} />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex h-11 items-center rounded-pill px-6 text-label font-semibold text-white" style={{ background: isHex(draft.accent) ? draft.accent : "#999" }}>Add to cart</span>
              <span className="text-caption text-ink-muted">How a button will look.</span>
            </div>
            <AnimatePresence>
              {errors.accent && isHex(draft.accent) && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="alert" className="text-label text-danger">{errors.accent} You can't save until this is fixed.</motion.p>
              )}
            </AnimatePresence>
          </div>
        </Card>

        <Card title="Background, fonts and corners" description="Fine-tune the look of your whole shop.">
          <div className="flex flex-col gap-5">
            <div>
              <h3 className="mb-2 text-label font-semibold text-ink">Background</h3>
              <div role="radiogroup" aria-label="Background" className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
                {THEME_BACKGROUNDS.map((b) => (
                  <OptionCard key={b.value} label={b.label} selected={draft.theme.background === b.value} onClick={() => setIn("theme", { background: b.value })}>
                    <span className="h-10 w-full sm:min-w-[6rem] rounded-tile border border-border" style={{ background: b.swatch }} aria-hidden="true" />
                    <span className="text-label font-medium text-ink">{b.label}</span>
                  </OptionCard>
                ))}
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-label font-semibold text-ink">Fonts</h3>
              <div role="radiogroup" aria-label="Font pair" className="grid gap-3 sm:grid-cols-3">
                {FONT_PAIRS.map((f) => (
                  <OptionCard key={f.value} label={f.label} selected={draft.theme.fontPair === f.value} onClick={() => setIn("theme", { fontPair: f.value })}>
                    <span className="text-[1.5rem] font-bold leading-8 text-ink" style={{ fontFamily: f.family }} aria-hidden="true">Aa</span>
                    <span className="text-label font-medium text-ink">{f.label}</span>
                    <span className="text-caption text-ink-muted" style={{ fontFamily: f.family }}>{f.sample}</span>
                  </OptionCard>
                ))}
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-label font-semibold text-ink">Corners</h3>
              <div role="radiogroup" aria-label="Corners" className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
                {THEME_CORNERS.map((c) => (
                  <OptionCard key={c.value} label={c.label} selected={(draft.theme.corners || "soft") === c.value} onClick={() => setIn("theme", { corners: c.value })}>
                    <span className="h-10 w-full sm:min-w-[6rem] border-2 border-ink/70 bg-tile" style={{ borderRadius: c.radius }} aria-hidden="true" />
                    <span className="text-label font-medium text-ink">{c.label}</span>
                  </OptionCard>
                ))}
              </div>
            </div>
          </div>
        </Card>

        <Card title="Contact details" description="Shown in the footer, on the Contact page and on order tracking.">
          <ContactFields contact={draft.contact} onChange={(contact) => set({ contact })} />
          {errors.email && <p role="alert" className="mt-2 text-caption text-danger">{errors.email}</p>}
        </Card>

        <Card title="Social links" description="Only filled-in links are shown.">
          <SocialFields social={draft.social} onChange={(social) => set({ social })} />
          {Object.keys(errors).filter((k) => k.startsWith("social.")).map((k) => <p key={k} role="alert" className="mt-2 text-caption text-danger">{k.slice(7)}: {errors[k]}</p>)}
        </Card>
      </div>
    </PreviewLayout>
  );
}
