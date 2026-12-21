import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ImageSquare } from "@phosphor-icons/react";
import { imageUrl, srcSet, tinyUrl, widthsFor } from "../lib/image";

const toRatio = (r) => {
  if (!r) return null;
  if (typeof r === "number") return r;
  const [a, b] = String(r).split(/[/:]/).map(Number);
  return a && b ? a / b : null;
};

/**
 * Storefront image: reserved box (aspect-ratio or parent-sized) with a tile-colour placeholder, optional blurred
 * preview (known CDNs only), fade-in on load, srcset/sizes through lib/image, lazy by default
 * (`priority` = eager + fetchpriority=high), falls back to the original URL once, then to an icon.
 *
 * Props: src, alt, ratio ("3/4" | number | null = fill the parent), maxWidth (CSS px the image renders at most;
 * drives srcset widths), sizes, priority, fit ("cover" | "contain"), className (box), imgClassName, q.
 */
function StoreImg({ src, alt = "", ratio = "3/4", maxWidth = 640, sizes, priority = false, fit = "cover", q = 70, className = "", imgClassName = "", onLoad, onError }) {
  const [loaded, setLoaded] = useState(false);
  const [stage, setStage] = useState(0); // 0 = optimised url, 1 = original url, 2 = failed
  const ref = useRef(null);
  const r = toRatio(ratio);

  useEffect(() => { setLoaded(false); setStage(0); }, [src]);
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, [src, stage]);

  const widths = useMemo(() => widthsFor(maxWidth), [maxWidth]);
  const optimised = stage === 0 ? srcSet(src, widths, { q }) : undefined;
  const mainSrc = stage === 0 ? imageUrl(src, { w: widths[Math.min(widths.length - 1, 2)] || 640, q }) : src;
  const tiny = useMemo(() => tinyUrl(src), [src]);
  const fitCls = fit === "contain" ? "object-contain" : "object-cover";
  const boxStyle = r ? { aspectRatio: String(r) } : undefined;
  const baseW = widths[Math.min(widths.length - 1, 2)] || 640;

  return (
    <div style={boxStyle} className={`relative overflow-hidden bg-tile ${r ? "w-full" : "h-full w-full"} ${className}`}>
      {src && stage < 2 ? (
        <>
          {tiny && (
            <img src={tiny} alt="" aria-hidden="true" decoding="async" className={`absolute inset-0 h-full w-full scale-110 blur-md ${fitCls} transition-opacity duration-300 motion-reduce:transition-none ${loaded ? "opacity-0" : "opacity-100"}`} />
          )}
          <img
            ref={ref}
            src={mainSrc}
            srcSet={optimised}
            sizes={optimised ? sizes || "(min-width: 1600px) 16vw, (min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw" : undefined}
            alt={alt}
            width={r ? baseW : undefined}
            height={r ? Math.round(baseW / r) : undefined}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            // lowercase on purpose: React 18 does not know `fetchPriority`
            {...(priority ? { fetchpriority: "high" } : {})}
            onLoad={(e) => { setLoaded(true); onLoad?.(e); }}
            onError={(e) => {
              if (stage === 0 && mainSrc !== src) setStage(1);
              else { setStage(2); onError?.(e); }
            }}
            className={`relative h-full w-full ${fitCls} transition-opacity duration-300 motion-reduce:transition-none ${loaded ? "opacity-100" : "opacity-0"} ${imgClassName}`}
          />
        </>
      ) : (
        <div className="absolute inset-0 grid place-items-center text-ink-muted" role={alt ? "img" : undefined} aria-label={alt || undefined}>
          <ImageSquare size={28} weight="light" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}

export default memo(StoreImg);
