import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import useMediaQuery from "../hooks/useMediaQuery";
import useInView from "../hooks/useInView";
import { useAds } from "./AdsProvider";
import { providers } from "./providers";
import { bumpFreq, readFreq, resolveSlot } from "./slots";

/** Ads never render on these (checkout, payment, order pages). */
const BLOCKED = /^\/(checkout|order)(\/|$)/;

/**
 * One ad placement. Reserves the exact IAB size (no layout shift), loads lazily ~300px before it scrolls in,
 * labels itself, and collapses without leaving a gap when there is nothing to show (no fill / blocked / error).
 * `fill` = take the height of the surrounding grid cell (in-feed). `onCollapse` lets a grid drop the cell.
 */
export default function AdSlot({ placement: id, className = "", context, index = 0, fill = false, onCollapse }) {
  const { pathname } = useLocation();
  const ads = useAds();
  const desktop = useMediaQuery("(min-width: 768px)");
  const root = useRef(null);
  const [status, setStatus] = useState("idle"); // idle | active | filled | empty | gone
  const counted = useRef(false);
  const cfg = ads.config;
  const placement = useMemo(() => (cfg.placements || []).find((p) => p.id === id), [cfg.placements, id]);
  const provider = placement ? providers[placement.provider] : null;

  const blocked = BLOCKED.test(pathname) || !cfg.enabled || !placement?.enabled || !provider;
  const cap = placement?.frequencyCapPerSession || 0;
  const [capped] = useState(() => (cap > 0 ? readFreq(id) >= cap : false));
  const allowed = !blocked && !capped && provider.canRun(cfg, ads.consentOk, placement);
  const near = useInView(root, { rootMargin: "300px 0px", disabled: !allowed });
  const active = allowed && near;
  const slot = useMemo(() => (placement ? resolveSlot(placement, desktop) : null), [placement, desktop]);

  useEffect(() => {
    if (!active) return;
    setStatus((s) => (s === "idle" ? "active" : s));
    if (!counted.current && cap > 0) { counted.current = true; bumpFreq(id); }
  }, [active, cap, id]);

  // nothing answered in 12 s (blocked script, silent failure): treat as no fill
  useEffect(() => {
    if (status !== "active") return undefined;
    const t = setTimeout(() => setStatus((s) => (s === "active" ? "empty" : s)), 12000);
    return () => clearTimeout(t);
  }, [status]);

  // fade out, then remove from the layout entirely
  useEffect(() => {
    if (status !== "empty") return undefined;
    const t = setTimeout(() => { setStatus("gone"); onCollapse?.(); }, 260);
    return () => clearTimeout(t);
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const ctx = useMemo(() => ({
    cfg, context, index,
    onFill: () => setStatus((s) => (s === "gone" ? s : "filled")),
    onEmpty: () => setStatus((s) => (s === "gone" ? s : "empty")),
  }), [cfg, context, index]);

  if (!allowed || status === "gone") return null;

  const size = slot.size;
  const boxStyle = fill
    ? { height: "100%" }
    : size
      ? { width: size.w, maxWidth: "100%", aspectRatio: `${size.w} / ${size.h}` }
      : { width: "100%", height: slot.fluidH };

  return (
    <aside ref={root} aria-label="Advertisement" data-ad-placement={id} data-ad-status={status} className={`${fill ? "absolute inset-0 flex flex-col" : "mx-auto w-fit max-w-full"} ${size || fill ? "" : "!w-full"} ${className}`} style={{ opacity: status === "empty" ? 0 : 1, transition: "opacity 220ms ease" }}>
      <p className="mb-1 flex h-3.5 items-center text-[10px] font-semibold uppercase leading-none tracking-[0.1em] text-ink-muted">{provider.label}</p>
      <div className={`relative overflow-hidden ${active ? "" : "bg-tile"} ${fill ? "min-h-0 flex-1" : ""}`} style={fill ? undefined : boxStyle}>
        {active && provider.render(slot, ctx)}
      </div>
    </aside>
  );
}
