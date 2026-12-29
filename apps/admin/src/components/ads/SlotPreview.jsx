import { useEffect, useRef, useState } from "react";
import { AD_FLUID_HEIGHT, AD_PLACEMENT_LABELS, AD_SLOT_SIZES } from "@looq-store/shared";
import { Dialog } from "@looq-store/shared/ui";
import { SLOT_LABELS, providerLabel, slotLabel } from "../../lib/ads";
import { Segmented } from "../common";

const PROVIDER_TONE = {
  google: "bg-[#e8f0fe] text-[#1a56c4] border-[#aac4f5]",
  thirdparty: "bg-[#fff4e0] text-[#9a5b00] border-[#f0cf90]",
  direct: "bg-accent-soft text-accent-strong border-accent/30",
  sponsored: "bg-tile text-ink border-border",
};

/** A box at the REAL pixel size of the slot, scaled down (with a label) if wider than the panel. */
export function SlotBox({ slot, provider, maxWidth }) {
  const size = AD_SLOT_SIZES[slot];
  const fluid = !size;
  const w = size ? size.w : Math.max(260, Math.min(maxWidth || 600, 600));
  const h = size ? size.h : (AD_FLUID_HEIGHT[slot] || 250);
  const scale = maxWidth && w > maxWidth ? maxWidth / w : 1;
  return (
    <div className="flex flex-col items-start gap-2">
      <div style={{ width: w * scale, height: h * scale }} className="relative">
        <div
          style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "top left" }}
          className={`absolute left-0 top-0 flex flex-col items-center justify-center gap-1 border-2 border-dashed ${PROVIDER_TONE[provider] || PROVIDER_TONE.direct}`}
        >
          <span className="rounded-sm bg-black/10 px-1.5 text-[10px] font-semibold uppercase tracking-wide">Ad</span>
          <span className="text-[15px] font-semibold">{providerLabel(provider)} · {fluid ? (slot === "native_infeed" ? "native card" : "responsive") : `${w}×${h}`}</span>
          <span className="text-[12px] opacity-80">{SLOT_LABELS[slot]}</span>
        </div>
      </div>
      <p className="text-caption text-ink-muted">
        {fluid ? `Fluid slot — fills its container; ${h}px is reserved so the page doesn't jump.` : scale < 1 ? `Real size ${w}×${h}px, shown at ${Math.round(scale * 100)}% to fit this panel.` : `Shown at real size ${w}×${h}px.`}
      </p>
    </div>
  );
}

export default function SlotPreviewDialog({ placement, onClose }) {
  const [device, setDevice] = useState("desktop");
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, [placement]);
  const slot = placement ? placement[device] : "leaderboard";
  return (
    <Dialog
      open={!!placement}
      onClose={onClose}
      size="xl"
      title={placement ? AD_PLACEMENT_LABELS[placement.id] : "Preview"}
      description={placement ? `${slotLabel(slot)} — what the slot occupies on a ${device}.` : ""}
    >
      <div className="flex flex-col gap-4">
        <Segmented label="Device" value={device} onChange={setDevice} options={[{ value: "desktop", label: "Desktop slot" }, { value: "mobile", label: "Mobile slot" }]} />
        <div ref={ref} className="overflow-hidden rounded-card border border-border bg-tile/60 p-3">
          {width > 0 && placement && <SlotBox slot={slot} provider={placement.provider} maxWidth={width - 24} />}
        </div>
        <p className="text-caption text-ink-muted">Placeholder only — real creatives are served by the chosen provider on the storefront.</p>
      </div>
    </Dialog>
  );
}
