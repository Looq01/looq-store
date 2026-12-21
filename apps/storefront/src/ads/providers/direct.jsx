import { useEffect, useRef, useState } from "react";
import { adEvent, api, apiUrl } from "../../lib/api";
import { safeHref } from "../../lib/format";
import useImpression from "../useImpression";

function DirectAd({ slot, ctx }) {
  const { placement, size, device } = slot;
  const [ad, setAd] = useState(null);
  const [ready, setReady] = useState(false);
  const box = useRef(null);
  const video = useRef(null);
  const { onFill, onEmpty } = ctx;

  useEffect(() => {
    const c = new AbortController();
    api.adsDirect(placement.id, device, { signal: c.signal })
      .then((r) => { if (r?.ad && r.ad.mediaUrl) setAd(r.ad); else onEmpty(); })
      .catch((e) => { if (e?.name !== "AbortError") onEmpty(); });
    return () => c.abort();
  }, [placement.id, device]); // eslint-disable-line react-hooks/exhaustive-deps

  // video only plays while on screen (and never with reduced motion)
  useEffect(() => {
    const v = video.current;
    if (!v || typeof IntersectionObserver === "undefined") return undefined;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !reduced) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.25 });
    io.observe(v);
    return () => io.disconnect();
  }, [ad]);

  useImpression(box, ready && !!ad, () => adEvent({ kind: "impression", adId: ad.id, placement: placement.id }));

  if (!ad) return null;
  const href = ad.clickUrl ? (safeHref(ad.clickUrl) ? apiUrl(ad.clickUrl) : "") : "";
  const media = ad.mediaKind === "video" ? (
    <video ref={video} src={ad.mediaUrl} poster={ad.posterUrl || undefined} muted loop playsInline preload="metadata" aria-label={ad.alt || ad.name || "Advertisement"} onLoadedData={() => { setReady(true); onFill(); }} onError={onEmpty} className="h-full w-full object-cover" />
  ) : (
    <img src={ad.mediaUrl} alt={ad.alt || ad.name || "Advertisement"} width={size?.w} height={size?.h} loading="lazy" decoding="async" onLoad={() => { setReady(true); onFill(); }} onError={onEmpty} className="h-full w-full object-cover" />
  );
  return (
    <div ref={box} className="h-full w-full overflow-hidden bg-tile">
      {href ? <a href={href} target="_blank" rel="sponsored noopener noreferrer" className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-inset" aria-label={ad.sponsor ? `${ad.alt || ad.name || "Advertisement"} (sponsored by ${ad.sponsor})` : undefined}>{media}</a> : media}
    </div>
  );
}

const direct = {
  id: "direct",
  label: "Ad",
  /** First-party: no third-party scripts or cookies, always allowed. */
  canRun: () => true,
  render: (slot, ctx) => <DirectAd slot={slot} ctx={ctx} />,
};
export default direct;
