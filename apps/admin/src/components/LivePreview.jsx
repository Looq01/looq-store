import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowClockwise, ArrowSquareOut, DeviceMobile, DeviceTablet, Desktop, Eye, PlugsConnected, X } from "@phosphor-icons/react";
import { Button, IconButton } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { safeHttpUrl, useDebounced, useMedia, useStorefrontUrl } from "../lib/util";
import { MiniSelect, Segmented } from "./common";

const DEVICES = {
  mobile: { label: "Mobile", icon: DeviceMobile, w: 390, h: 800 },
  tablet: { label: "Tablet", icon: DeviceTablet, w: 820, h: 1000 },
  desktop: { label: "Desktop", icon: Desktop, w: 1440, h: 900 },
};

const BASE_ROUTES = [
  { value: "/", label: "Home" },
  { value: "/shop", label: "Product list" },
  { value: "/cart", label: "Cart" },
];

/**
 * Real storefront preview: an <iframe> of the storefront (?lsPreview=1). Once the storefront posts
 * {type:"looq-preview-ready"} we send {type:"looq-preview-config", config, ads?} (debounced 250 ms on every change).
 */
export default function LivePreview({ config, ads, routes: extraRoutes, defaultRoute = "/", className = "" }) {
  const reduced = useReducedMotion();
  const [storeUrl] = useStorefrontUrl();
  const base = safeHttpUrl(storeUrl);
  const origin = useMemo(() => { try { return base ? new URL(base).origin : ""; } catch { return ""; } }, [base]);

  // on a phone the 1440px desktop frame scales down to an unreadable thumbnail, so start on Mobile
  const [device, setDevice] = useState(() => (typeof window !== "undefined" && window.matchMedia?.("(max-width: 639px)").matches ? "mobile" : "desktop"));
  const [route, setRoute] = useState(defaultRoute);
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState("loading"); // loading | ready | unreachable | silent
  const [cats, setCats] = useState([]);
  const [productHandle, setProductHandle] = useState("");

  const frameRef = useRef(null);
  const wrapRef = useRef(null);
  const [avail, setAvail] = useState(0);
  const [vh, setVh] = useState(() => (typeof window !== "undefined" ? window.innerHeight : 900));
  useEffect(() => { const h = () => setVh(window.innerHeight); window.addEventListener("resize", h); return () => window.removeEventListener("resize", h); }, []);
  const latest = useRef({ config, ads });
  latest.current = { config, ads };
  const readyRef = useRef(false);

  /* catalogue-derived routes (best effort) */
  useEffect(() => {
    const ctl = new AbortController();
    api.categoriesTop(ctl.signal).then((r) => setCats((r.items || []).slice(0, 8))).catch(() => {});
    api.sampleProducts(ctl.signal).then((r) => setProductHandle(r.items?.[0]?.handle || "")).catch(() => {});
    return () => ctl.abort();
  }, []);

  const routes = useMemo(() => [
    ...BASE_ROUTES,
    ...(productHandle ? [{ value: `/product/${productHandle}`, label: "Product page" }] : []),
    ...cats.map((c) => ({ value: `/c/${c.handle}`, label: `Category: ${c.name}` })),
    ...(extraRoutes || []),
  ], [cats, productHandle, extraRoutes]);

  const src = useMemo(() => {
    if (!base) return "";
    try {
      const u = new URL(route, origin);
      u.searchParams.set("lsPreview", "1");
      return u.toString();
    } catch { return ""; }
  }, [base, origin, route]);

  /* reachability probe + load timeout */
  useEffect(() => {
    readyRef.current = false;
    setState("loading");
    if (!src) { setState("unreachable"); return undefined; }
    let alive = true;
    const ctl = new AbortController();
    fetch(origin, { mode: "no-cors", signal: ctl.signal, cache: "no-store" }).catch(() => { if (alive && !readyRef.current) setState("unreachable"); });
    const t = setTimeout(() => { if (alive && !readyRef.current) setState((s) => (s === "loading" ? "silent" : s)); }, 9000);
    return () => { alive = false; ctl.abort(); clearTimeout(t); };
  }, [src, origin, nonce]);

  const post = useCallback(() => {
    const win = frameRef.current?.contentWindow;
    if (!win || !origin || !readyRef.current) return;
    const { config: c, ads: a } = latest.current;
    if (!c) return;
    const msg = { type: "looq-preview-config", config: c };
    if (a) msg.ads = a;
    try { win.postMessage(JSON.parse(JSON.stringify(msg)), origin); } catch { /* origin mismatch / cloning error */ }
  }, [origin]);

  useEffect(() => {
    const onMsg = (e) => {
      if (e.origin !== origin || e.source !== frameRef.current?.contentWindow) return;
      if (e.data?.type === "looq-preview-ready") { readyRef.current = true; setState("ready"); post(); }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [origin, post]);

  const dConfig = useDebounced(config, 250);
  const dAds = useDebounced(ads, 250);
  useEffect(() => { post(); }, [dConfig, dAds, post]);

  /* fit-to-width */
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setAvail(e.contentRect.width));
    ro.observe(el);
    setAvail(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const dev = DEVICES[device];
  const pad = device === "mobile" ? 24 : device === "tablet" ? 20 : 0; // device bezel
  const outerW = dev.w + pad;
  const maxH = Math.max(420, Math.min(780, vh - 320));
  let scale = 1;
  let frameH = dev.h;
  if (device === "desktop") {
    scale = avail ? Math.min(1, avail / dev.w) : 1;
    frameH = Math.max(500, Math.round(maxH / scale));
  } else {
    scale = avail ? Math.min(1, avail / outerW, maxH / (dev.h + pad)) : 1;
  }
  const displayW = outerW * scale;
  const displayH = Math.round((frameH + pad) * scale);
  const left = Math.max(0, (avail - displayW) / 2);
  const showFrame = state !== "unreachable" && !!src;

  return (
    <div className={`flex min-w-0 flex-col gap-3 ${className}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented label="Device" value={device} onChange={setDevice} options={Object.entries(DEVICES).map(([value, d]) => ({ value, label: d.label }))} />
        <MiniSelect aria-label="Preview page" value={route} onChange={setRoute} options={routes.some((r) => r.value === route) ? routes : [...routes, { value: route, label: route }]} className="!w-auto min-w-[9rem] max-w-[14rem] flex-1" />
        <div className="ml-auto flex items-center gap-1.5">
          <IconButton icon={ArrowClockwise} label="Reload preview" size="sm" onClick={() => setNonce((n) => n + 1)} />
          {base && <a href={src || base} target="_blank" rel="noopener noreferrer" aria-label="Open in a new tab" className="ls-hit ls-apart grid h-8 w-8 place-items-center rounded-pill text-ink hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"><ArrowSquareOut size={18} aria-hidden="true" /></a>}
        </div>
      </div>

      <div ref={wrapRef} className="relative min-w-0 overflow-hidden rounded-card border border-border bg-tile/70 p-0" style={{ height: showFrame ? displayH : undefined, minHeight: showFrame ? undefined : 260 }}>
        {showFrame && (
          <div className="absolute left-0 top-0 origin-top-left" style={{ width: outerW, height: frameH + pad, left, transform: `scale(${scale})` }}>
            <motion.div
              key={device}
              initial={reduced ? false : { opacity: 0.4, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
              className={device === "desktop" ? "h-full w-full overflow-hidden bg-white" : "mx-auto h-full w-full bg-ink p-[10px] shadow-float"}
              style={device === "desktop" ? undefined : { borderRadius: device === "mobile" ? 44 : 28 }}
            >
              <iframe
                key={`${src}|${nonce}`}
                ref={frameRef}
                title="Storefront preview"
                src={src}
                onLoad={() => { /* readiness is signalled by the storefront's postMessage */ }}
                allow="autoplay; fullscreen"
                // the storefront is a different site: it may run and use its own storage, but cannot navigate THIS (top) page.
                // The referrer (origin only) lets the storefront check it is being framed by this admin.
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
                referrerPolicy="strict-origin-when-cross-origin"
                className="block h-full w-full border-0 bg-white"
                style={device === "desktop" ? undefined : { borderRadius: device === "mobile" ? 34 : 20 }}
              />
            </motion.div>
          </div>
        )}

        <AnimatePresence>
          {state === "loading" && showFrame && (
            <motion.div initial={{ opacity: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-x-0 top-0 z-10 h-1 overflow-hidden bg-border">
              <motion.span className="block h-full w-1/3 bg-accent" animate={{ x: ["-100%", "300%"] }} transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }} />
            </motion.div>
          )}
        </AnimatePresence>

        {state === "unreachable" && <Unreachable base={base} origin={origin} onRetry={() => setNonce((n) => n + 1)} />}
        {state === "silent" && (
          <div className="absolute inset-x-3 bottom-3 z-10 rounded-card border border-warning/30 bg-surface/95 p-3 text-caption text-ink shadow-float backdrop-blur">
            <p className="font-semibold">Your shop opened, but live changes aren't showing here.</p>
            <p className="mt-0.5 text-ink-muted">Save your changes, then press Reload to see them.</p>
            {import.meta.env.DEV && <p className="mt-1 text-ink-muted">Developers: the storefront must be up to date, allow embedding from this admin (<code>frame-ancestors</code>, no <code>X-Frame-Options</code>) and be built with <code>VITE_ADMIN_ORIGIN</code> set to this admin address.</p>}
            <div className="mt-2 flex gap-2"><Button size="sm" variant="secondary" icon={ArrowClockwise} onClick={() => setNonce((n) => n + 1)}>Reload</Button></div>
          </div>
        )}
      </div>
    </div>
  );
}

function Unreachable({ base, origin, onRetry }) {
  // in the normal flow (not absolute) so the preview box grows with it and "Try again" is never clipped
  return (
    <div className="grid min-h-[260px] place-items-center p-6 text-center">
      <div className="flex max-w-sm flex-col items-center gap-3">
        <span className="grid h-14 w-14 place-items-center rounded-card bg-danger/10 text-danger" aria-hidden="true"><PlugsConnected size={26} /></span>
        <h3 className="text-title text-ink">{base ? "We can't open your shop right now" : "Add your shop's web address"}</h3>
        <p className="text-body text-ink-muted">
          {base
            ? <>So there is nothing to preview. Check your internet connection, and that the address under <em>Storefront → Your storefront link</em> is right{origin ? <> (<span className="break-all">{origin}</span>)</> : ""}.</>
            : <>Enter it under <em>Storefront → Your storefront link</em> to see your shop here.</>}
        </p>
        {import.meta.env.DEV && (
          <p className="text-caption text-ink-muted">Developers: start the storefront with <code className="rounded bg-tile px-1.5 py-0.5 text-ink">npm run dev:web</code> (http://localhost:5173 by default).</p>
        )}
        <Button variant="secondary" icon={ArrowClockwise} onClick={onRetry}>Try again</Button>
      </div>
    </div>
  );
}

/**
 * Hides a floating control while the page is scrolled down, so it doesn't sit on the rows and switches
 * being worked on. It returns on scrolling up, at the top and at the very end of the page.
 */
function useHideOnScrollDown(active) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!active) return undefined;
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const atEdge = y <= 8 || y + window.innerHeight >= document.documentElement.scrollHeight - 8;
      if (!atEdge && Math.abs(y - last) < 6) return; // ignore jitter, but keep accumulating slow scrolls
      setHidden(!atEdge && y > last);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [active]);
  return [hidden, setHidden];
}

/**
 * Layout helper: editor on the left, sticky live preview on the right (xl+). On smaller screens the preview
 * opens from a floating "Preview" button in a full-height sheet. Only one iframe is ever mounted.
 */
export function PreviewLayout({ children, previewProps, show = true, title = "Live preview" }) {
  const wide = useMedia("(min-width: 1280px)");
  const [open, setOpen] = useState(false);
  const [tucked, setTucked] = useHideOnScrollDown(show && !wide);
  useEffect(() => { if (wide) setOpen(false); }, [wide]);
  return (
    <div className={show ? "grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(380px,520px)] 2xl:grid-cols-[minmax(0,1fr)_minmax(440px,620px)]" : ""}>
      {/* the bottom padding lets the last controls scroll clear of the floating Preview button */}
      <div className={`min-w-0 ${show ? "pb-16 xl:pb-0" : ""}`}>{children}</div>
      {!show ? null : wide ? (
        <aside className="min-w-0">
          <div className="sticky top-36 rounded-card border border-border bg-surface p-4">
            <h2 className="mb-3 flex items-center gap-2 text-[1.0625rem] font-semibold text-ink"><Eye size={18} aria-hidden="true" /> {title}</h2>
            <LivePreview {...previewProps} />
          </div>
        </aside>
      ) : (
        <>
          <motion.button
            type="button"
            onClick={() => setOpen(true)}
            onFocus={() => setTucked(false)}
            initial={{ opacity: 0, y: 16 }} animate={tucked ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 }}
            className={`${tucked ? "pointer-events-none" : ""} fixed bottom-24 right-4 z-30 inline-flex h-12 items-center gap-2 rounded-pill bg-ink px-5 text-label font-semibold text-bg shadow-float outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 lg:bottom-6`}
          >
            <Eye size={18} aria-hidden="true" /> Preview
          </motion.button>
          <PreviewSheet open={open} onClose={() => setOpen(false)} title={title}><LivePreview {...previewProps} /></PreviewSheet>
        </>
      )}
    </div>
  );
}

function PreviewSheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.documentElement.style.overflow = prev; };
  }, [open, onClose]);
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[900] flex items-end">
          <motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} aria-hidden="true" />
          <motion.div
            role="dialog" aria-modal="true" aria-label={title}
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 380, damping: 40 }}
            className="relative flex max-h-[94dvh] w-full flex-col rounded-t-sheet bg-surface font-inter text-ink shadow-float"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
              <h2 className="text-title">{title}</h2>
              <IconButton icon={X} label="Close preview" size="sm" onClick={onClose} />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
