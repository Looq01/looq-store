import { useEffect, useRef, useState } from "react";
import StoreImg from "../components/StoreImg";
import useInView from "../hooks/useInView";

/** Muted looping video that only loads when near the screen, plays only while visible, and never autoplays with reduced motion. */
export function LazyVideo({ src, poster, label, className = "" }) {
  const ref = useRef(null);
  const near = useInView(ref, { rootMargin: "300px 0px" });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v || !near || typeof IntersectionObserver === "undefined") return undefined;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !reduced) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.2 });
    io.observe(v);
    return () => io.disconnect();
  }, [near]);
  if (failed) return poster ? <StoreImg src={poster} alt={label || ""} ratio={null} maxWidth={1920} sizes="100vw" /> : <div className="h-full w-full bg-tile" />;
  return (
    <video ref={ref} src={near ? src : undefined} poster={poster || undefined} muted loop playsInline preload={near ? "metadata" : "none"} aria-label={label || undefined} aria-hidden={label ? undefined : true} onError={() => setFailed(true)} className={`h-full w-full object-cover ${className}`} />
  );
}

/** Image or video from a section `MediaRef`, filling its parent. */
export default function Media({ media, priority = false, maxWidth = 1920, sizes = "100vw", alt }) {
  if (!media?.url) return <div className="h-full w-full bg-tile" aria-hidden="true" />;
  if (media.kind === "video") return <LazyVideo src={media.url} poster={media.poster} label={alt ?? media.alt} />;
  // Banners are mostly people: keep the upper part (faces) in frame when a tall photo is cropped wide.
  return <StoreImg src={media.url} alt={alt ?? media.alt ?? ""} ratio={null} priority={priority} maxWidth={maxWidth} sizes={sizes} imgClassName="object-[center_25%]" />;
}
