import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Megaphone, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { AD_PLACEMENT_LABELS } from "@looq-store/shared";
import { Button, Checkbox, Dialog, EmptyState, Input, Switch, toast } from "@looq-store/shared/ui";
import { api } from "../../lib/api";
import { PLACEMENT_IDS, blankCreative, fromLocalInput, toLocalInput } from "../../lib/ads";
import { errMsg, fmtDateTime, fmtNum, isHttpUrl, isMediaUrl, useAsync } from "../../lib/util";
import { Card, ErrorState, Labeled, MiniInput, Pill, Segmented, TableSkeleton, Thumb } from "../common";

const num = (v) => new Intl.NumberFormat("en-IN").format(v || 0);
const items = (r) => (Array.isArray(r) ? r : r?.items || r?.creatives || []);

function CreativeDialog({ open, initial, onClose, onSaved }) {
  const [f, setF] = useState(blankCreative());
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const isNew = !initial?.id;

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setF(initial ? { ...blankCreative(), ...initial, mobileMediaUrl: initial.mobileMediaUrl || "", startAt: toLocalInput(initial.startAt), endAt: toLocalInput(initial.endAt) } : blankCreative());
  }, [open, initial]);

  const set = (patch) => setF((s) => ({ ...s, ...patch }));
  const togglePlacement = (id, on) => set({ placements: on ? [...f.placements, id] : f.placements.filter((x) => x !== id) });

  const submit = async () => {
    const e = {};
    if (!f.name.trim()) e.name = "Give it a name";
    if (!f.sponsor.trim()) e.sponsor = "Who is it for?";
    if (!isMediaUrl(f.mediaUrl)) e.mediaUrl = "Needs a full http(s) URL";
    if (f.mobileMediaUrl.trim() && !isMediaUrl(f.mobileMediaUrl)) e.mobileMediaUrl = "Needs a full http(s) URL";
    if (!f.alt.trim()) e.alt = "Describe the ad for screen readers";
    if (!isHttpUrl(f.link)) e.link = "Destination must be a full http(s) address";
    if (!f.placements.length) e.placements = "Choose at least one placement";
    if (f.startAt && f.endAt && new Date(f.endAt) <= new Date(f.startAt)) e.endAt = "The end must be after the start";
    if (!Number.isInteger(Number(f.weight)) || Number(f.weight) < 1) e.weight = "Whole number, 1 or more";
    setErrors(e);
    if (Object.keys(e).length) { toast.error("Please fix the highlighted fields."); return; }
    setBusy(true);
    try {
      const body = {
        name: f.name.trim(), sponsor: f.sponsor.trim(), active: !!f.active, placements: f.placements, mediaKind: f.mediaKind,
        mediaUrl: f.mediaUrl.trim(), alt: f.alt.trim(), link: f.link.trim(), weight: Number(f.weight),
      };
      if (f.mobileMediaUrl.trim()) body.mobileMediaUrl = f.mobileMediaUrl.trim();
      const s = fromLocalInput(f.startAt); const en = fromLocalInput(f.endAt);
      if (s) body.startAt = s;
      if (en) body.endAt = en;
      const saved = isNew ? await api.createCreative(body) : await api.updateCreative(initial.id, { ...body, id: initial.id });
      toast.success(isNew ? "Creative created" : "Creative saved");
      onSaved(saved);
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="xl"
      title={isNew ? "New direct ad" : "Edit direct ad"}
      description="House or sponsor creatives served from your own server — no third-party scripts."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}>{isNew ? "Create ad" : "Save ad"}</Button></>}
    >
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Name" hint="Internal label" value={f.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} maxLength={80} data-autofocus />
          <Input label="Sponsor" hint="Shown as “Ad · Sponsor”" value={f.sponsor} onChange={(e) => set({ sponsor: e.target.value })} error={errors.sponsor} maxLength={60} />
        </div>
        <div className="flex flex-col gap-2">
          <Segmented label="Media type" value={f.mediaKind} onChange={(mediaKind) => set({ mediaKind })} options={[{ value: "image", label: "Image" }, { value: "video", label: "Video" }]} />
          <div className="grid gap-3 sm:grid-cols-[3.5rem_1fr]">
            <Thumb src={f.mediaKind === "image" ? f.mediaUrl : ""} size="h-14 w-14" />
            <Input label={f.mediaKind === "video" ? "Video URL (mp4 / webm)" : "Image URL"} type="url" inputMode="url" placeholder="https://…" value={f.mediaUrl} onChange={(e) => set({ mediaUrl: e.target.value.trim() })} error={errors.mediaUrl} />
          </div>
          <Input label="Mobile creative URL (optional)" hint="Used on phones; falls back to the main media." type="url" inputMode="url" placeholder="https://…" value={f.mobileMediaUrl} onChange={(e) => set({ mobileMediaUrl: e.target.value.trim() })} error={errors.mobileMediaUrl} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Alt text" value={f.alt} onChange={(e) => set({ alt: e.target.value })} error={errors.alt} maxLength={140} />
          <Input label="Destination link" type="url" inputMode="url" placeholder="https://…" value={f.link} onChange={(e) => set({ link: e.target.value.trim() })} error={errors.link} hint="Clicks are counted, then redirected here." />
        </div>
        <fieldset>
          <legend className="mb-1.5 text-label text-ink">Placements</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {PLACEMENT_IDS.map((id) => <Checkbox key={id} label={AD_PLACEMENT_LABELS[id]} checked={f.placements.includes(id)} onChange={(on) => togglePlacement(id, on)} />)}
          </div>
          {errors.placements && <p role="alert" className="mt-1.5 text-caption text-danger">{errors.placements}</p>}
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-3">
          <Labeled label="Starts (optional)">{(id) => <MiniInput id={id} type="datetime-local" value={f.startAt} onChange={(e) => set({ startAt: e.target.value })} />}</Labeled>
          <Labeled label="Ends (optional)" error={errors.endAt}>{(id) => <MiniInput id={id} type="datetime-local" value={f.endAt} onChange={(e) => set({ endAt: e.target.value })} className={errors.endAt ? "border-danger" : ""} />}</Labeled>
          <Labeled label="Rotation weight" hint="Higher = shown more often" error={errors.weight}>{(id) => <MiniInput id={id} type="number" min="1" step="1" value={f.weight} onChange={(e) => set({ weight: e.target.value })} />}</Labeled>
        </div>
        <Switch label="Active" description="Inactive ads are never served." checked={f.active} onChange={(active) => set({ active })} />
      </div>
    </Dialog>
  );
}

export default function Creatives({ prefill, onPrefillUsed }) {
  const reduced = useReducedMotion();
  const list = useAsync(async () => {
    const [c, s] = await Promise.all([api.adCreatives(), api.adStats().catch(() => null)]);
    return { creatives: items(c), stats: Object.fromEntries((s?.creatives || []).map((x) => [x.id, x])) };
  }, []);
  const [dlg, setDlg] = useState({ open: false, initial: null });
  const [del, setDel] = useState(null);
  const [delBusy, setDelBusy] = useState(false);
  // the assistant proposed a creative: open the "New direct ad" dialog filled in (paused, nothing saved)
  useEffect(() => {
    if (!prefill) return;
    setDlg({ open: true, initial: prefill });
    onPrefillUsed?.();
  }, [prefill, onPrefillUsed]);

  const rows = list.data?.creatives || [];
  const stats = list.data?.stats || {};
  const totals = useMemo(() => rows.reduce((a, c) => { const s = stats[c.id] || c; a.i += s.impressions || 0; a.c += s.clicks || 0; return a; }, { i: 0, c: 0 }), [rows, stats]);

  const toggle = async (c, active) => {
    const prev = list.data;
    list.setData((d) => d && { ...d, creatives: d.creatives.map((x) => (x.id === c.id ? { ...x, active } : x)) });
    try { await api.updateCreative(c.id, { ...c, active }); }
    catch (e) { list.setData(prev); toast.error(errMsg(e)); }
  };

  const doDelete = async () => {
    setDelBusy(true);
    try { await api.deleteCreative(del.id); toast.success("Ad deleted"); setDel(null); list.reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setDelBusy(false); }
  };

  return (
    <Card
      title="Direct ads"
      description="House ads and sponsor creatives. Served by weighted rotation among active, in-schedule ads for the placement."
      bodyClassName="p-0"
      action={<Button size="sm" icon={Plus} onClick={() => setDlg({ open: true, initial: null })}>New ad</Button>}
    >
      {list.loading && !list.data ? <TableSkeleton rows={4} />
        : list.error && !list.data ? <ErrorState error={list.error} onRetry={list.reload} title="Couldn't load your ads" />
        : rows.length === 0 ? (
          <EmptyState icon={Megaphone} title="No direct ads yet" description="Create a banner for your own promotion or for a sponsor, choose where it shows, and track impressions and clicks here." actionLabel="Create your first ad" onAction={() => setDlg({ open: true, initial: null })} />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-px border-b border-border bg-border text-center">
              {[["Impressions", num(totals.i)], ["Clicks", num(totals.c)], ["CTR", totals.i ? `${((totals.c / totals.i) * 100).toFixed(2)}%` : "—"]].map(([k, v]) => (
                <div key={k} className="bg-surface px-3 py-3"><p className="text-caption text-ink-muted">{k}</p><p className="text-title tabular-nums text-ink">{v}</p></div>
              ))}
            </div>
            <ul className="divide-y divide-border/70">
              <AnimatePresence initial={false}>
                {rows.map((c) => {
                  const s = stats[c.id] || c;
                  const impressions = s.impressions || 0; const clicks = s.clicks || 0;
                  const ctr = impressions ? (clicks / impressions) * 100 : 0;
                  const now = Date.now();
                  const scheduled = c.startAt && new Date(c.startAt) > now; const ended = c.endAt && new Date(c.endAt) < now;
                  return (
                    <motion.li key={c.id} layout={reduced ? false : "position"} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <Thumb src={c.mediaKind === "image" ? c.mediaUrl : ""} size="h-14 w-14" />
                        <div className="min-w-0">
                          <p className="truncate text-body font-semibold text-ink">{c.name}</p>
                          <p className="truncate text-caption text-ink-muted">{c.sponsor} · weight {c.weight}{c.startAt || c.endAt ? ` · ${c.startAt ? fmtDateTime(c.startAt) : "now"} → ${c.endAt ? fmtDateTime(c.endAt) : "open-ended"}` : ""}</p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {ended ? <Pill tone="neutral">Ended</Pill> : scheduled ? <Pill tone="warning">Scheduled</Pill> : null}
                            {(c.placements || []).slice(0, 3).map((p) => <Pill key={p}>{AD_PLACEMENT_LABELS[p] || p}</Pill>)}
                            {(c.placements || []).length > 3 && <Pill>+{c.placements.length - 3}</Pill>}
                          </div>
                        </div>
                      </div>
                      <dl className="grid grid-cols-3 gap-4 text-right sm:w-[17rem]">
                        <div><dt className="text-caption text-ink-muted">Views</dt><dd className="text-body font-semibold tabular-nums">{fmtNum(impressions)}</dd></div>
                        <div><dt className="text-caption text-ink-muted">Clicks</dt><dd className="text-body font-semibold tabular-nums">{fmtNum(clicks)}</dd></div>
                        <div><dt className="text-caption text-ink-muted">CTR</dt><dd className="text-body font-semibold tabular-nums">{impressions ? `${ctr.toFixed(2)}%` : "—"}</dd></div>
                      </dl>
                      <div className="flex items-center gap-1 sm:justify-end">
                        <Switch checked={!!c.active} onChange={(v) => toggle(c, v)} aria-label={`${c.active ? "Pause" : "Activate"} ${c.name}`} />
                        <Button size="sm" variant="ghost" icon={PencilSimple} aria-label={`Edit ${c.name}`} onClick={() => setDlg({ open: true, initial: c })} />
                        <Button size="sm" variant="ghost" icon={Trash} aria-label={`Delete ${c.name}`} onClick={() => setDel(c)} />
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          </>
        )}

      <CreativeDialog open={dlg.open} initial={dlg.initial} onClose={() => setDlg((d) => ({ ...d, open: false }))} onSaved={() => { setDlg((d) => ({ ...d, open: false })); list.reload(); }} />
      <Dialog open={!!del} onClose={() => setDel(null)} size="sm" title="Delete this ad?" description="Its impressions and click history will go too."
        footer={<><Button variant="ghost" onClick={() => setDel(null)}>Keep it</Button><Button variant="danger" loading={delBusy} onClick={doDelete}>Delete</Button></>}>
        <p className="text-body text-ink">“{del?.name}” will stop showing immediately.</p>
      </Dialog>
    </Card>
  );
}
