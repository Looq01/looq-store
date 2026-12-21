import { useEffect, useMemo, useRef, useState } from "react";
import { ImageSquare } from "@phosphor-icons/react";

const WIDTHS = [320, 480, 768, 1080];

const isUnsplash = (u) => /^https?:\/\/images\.unsplash\.com\//.test(u);
const isCloudinary = (u) => /^https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(u);

function unsplash(u, w, q = 70) {
  try {
    const url = new URL(u);
    url.searchParams.set("w", String(w));
    url.searchParams.set("q", String(q));
    url.searchParams.set("auto", "format");
    return url.toString();
  } catch {
    return u;
  }
}

function cloudinary(u, transform) {
  return u.replace("/upload/", `/upload/${transform}/`);
}

function buildSrcSet(src) {
  if (!src) return undefined;
  if (isUnsplash(src)) return WIDTHS.map((w) => `${unsplash(src, w)} ${w}w`).join(", ");
  if (isCloudinary(src)) return WIDTHS.map((w) => `${cloudinary(src, `w_${w},f_auto,q_auto`)} ${w}w`).join(", ");
  return undefined;
}

function deriveThumb(src) {
  if (!src) return undefined;
  if (isUnsplash(src)) return unsplash(src, 24, 30);
  if (isCloudinary(src)) return cloudinary(src, "w_24,e_blur:200,f_auto,q_auto");
  return undefined;
}

/**
 * Smart image: fixed-ratio bg-tile box, blur-up from `thumb`, lazy by default,
 * auto srcSet for Unsplash/Cloudinary, neutral placeholder on error.
 * Props: src, thumb, alt, ratio ("3/4"), fit ("cover"|"contain"), className (on the box), imgClassName,
 * sizes, priority. Pass ratio={null} to fill a parent that already sets its own size.
 */
export default function Img({ src, thumb, alt = "", ratio = "4/5", fit = "cover", className = "", imgClassName = "", sizes, priority = false }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [src]);

  // Cached images can finish before React attaches onLoad.
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, [src]);

  const srcSet = useMemo(() => buildSrcSet(src), [src]);
  const lowRes = thumb || deriveThumb(src);
  const fitCls = fit === "contain" ? "object-contain" : "object-cover";
  const boxStyle = ratio ? { aspectRatio: String(ratio).replace(":", " / ") } : undefined;

  return (
    <div style={boxStyle} className={`relative overflow-hidden bg-tile ${ratio ? "w-full" : "h-full w-full"} ${className}`}>
      {src && !failed ? (
        <>
          {lowRes && lowRes !== src && (
            <img
              src={lowRes}
              alt=""
              aria-hidden="true"
              decoding="async"
              className={`absolute inset-0 h-full w-full scale-110 blur-md ${fitCls} transition-opacity duration-300 motion-reduce:transition-none ${loaded ? "opacity-0" : "opacity-100"}`}
            />
          )}
          <img
            ref={ref}
            src={src}
            srcSet={srcSet}
            sizes={srcSet ? sizes || "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" : undefined}
            alt={alt}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={priority ? "high" : undefined}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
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
