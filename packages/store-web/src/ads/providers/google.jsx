import { useEffect, useId, useRef } from "react";
import { loadScriptOnce } from "../consent";
import Placeholder from "../Placeholder";

const ADSENSE = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js";
const GPT = "https://securepubads.g.doubleclick.net/tag/js/gpt.js";
const REFRESH_MS = 30000;

const CLIENT_RE = /^(ca-)?pub-\d{6,20}$/;
const SLOT_RE = /^\d{4,20}$/;
const PATH_RE = /^\/[\w\-./]+$/;

/** Which Google flavour a placement uses, from config only (never hardcoded ids). null = not configured. */
function modeOf(cfg, placement) {
  const g = cfg.google || {};
  const slot = String(placement.googleSlot || "").trim();
  if (!g.enabled || !slot) return null;
  if (PATH_RE.test(slot)) return { kind: "gpt", slot };
  const client = String(g.adsenseClientId || "").trim();
  if (CLIENT_RE.test(client) && SLOT_RE.test(slot)) return { kind: "adsense", slot, client: client.startsWith("ca-") ? client : `ca-${client}` };
  return null;
}

/* ---------------- AdSense ---------------- */
function AdsenseUnit({ client, slot, size, ctx }) {
  const ref = useRef(null);
  const pushed = useRef(false);
  const { onFill, onEmpty } = ctx;
  useEffect(() => {
    const ins = ref.current;
    if (!ins || pushed.current) return undefined;
    let dead = false;
    const mo = new MutationObserver(() => {
      const st = ins.getAttribute("data-ad-status");
      if (st === "unfilled") onEmpty();
      else if (st === "filled") onFill();
    });
    mo.observe(ins, { attributes: true, attributeFilter: ["data-ad-status"] });
    loadScriptOnce(`${ADSENSE}?client=${encodeURIComponent(client)}`, { crossorigin: "anonymous" })
      .then(() => {
        if (dead || pushed.current) return;
        pushed.current = true;
        try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { onEmpty(); }
      })
      .catch(onEmpty);
    return () => { dead = true; mo.disconnect(); };
  }, [client]); // eslint-disable-line react-hooks/exhaustive-deps
  const style = size ? { display: "inline-block", width: size.w, height: size.h } : { display: "block", minHeight: 50 };
  return (
    <ins ref={ref} className="adsbygoogle" style={style} data-ad-client={client} data-ad-slot={slot} {...(size ? {} : { "data-ad-format": "auto", "data-full-width-responsive": "true" })} />
  );
}

/* ---------------- Google Publisher Tag ---------------- */
const handlers = new Map(); // slot element id -> { onFill, onEmpty }
const lastRefresh = new Map(); // slot element id -> ts
let servicesOn = false;

function withGpt(fn) {
  window.googletag = window.googletag || { cmd: [] };
  loadScriptOnce(GPT).then(() => window.googletag.cmd.push(fn)).catch(() => fn(null));
}

function GptUnit({ path, size, ctx }) {
  const rid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const divId = `looq-gpt-${rid}`;
  const slotRef = useRef(null);
  const { onFill, onEmpty } = ctx;

  useEffect(() => {
    let dead = false;
    handlers.set(divId, { onFill, onEmpty });
    withGpt((gt) => {
      if (dead) return;
      if (!gt) { onEmpty(); return; }
      const g = window.googletag;
      const sizes = size ? [[size.w, size.h]] : [[300, 250], "fluid"];
      const slot = g.defineSlot(path, sizes, divId);
      if (!slot) { onEmpty(); return; }
      slotRef.current = slot;
      slot.addService(g.pubads());
      if (!servicesOn) {
        servicesOn = true;
        g.pubads().addEventListener("slotRenderEnded", (ev) => {
          const h = handlers.get(ev.slot.getSlotElementId());
          if (!h) return;
          lastRefresh.set(ev.slot.getSlotElementId(), Date.now());
          if (ev.isEmpty) h.onEmpty(); else h.onFill();
        });
        g.enableServices();
      }
      g.display(divId);
    });
    // never refresh a slot more than once per 30 s (tab coming back to the foreground)
    const onVis = () => {
      const s = slotRef.current;
      if (document.visibilityState !== "visible" || !s || !window.googletag?.pubads) return;
      if (Date.now() - (lastRefresh.get(divId) || 0) < REFRESH_MS) return;
      lastRefresh.set(divId, Date.now());
      window.googletag.cmd.push(() => window.googletag.pubads().refresh([s]));
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      dead = true;
      document.removeEventListener("visibilitychange", onVis);
      handlers.delete(divId);
      const s = slotRef.current;
      if (s && window.googletag?.destroySlots) window.googletag.cmd.push(() => window.googletag.destroySlots([s]));
    };
  }, [path, divId]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div id={divId} style={size ? { width: size.w, height: size.h } : { width: "100%", minHeight: 50 }} />;
}

function GoogleAd({ slot, ctx }) {
  const m = modeOf(ctx.cfg, slot.placement);
  const { onFill } = ctx;
  useEffect(() => { if (!m) onFill(); }, [!m]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!m) return <Placeholder name="Google ad slot" slot={slot} />;
  if (m.kind === "gpt") return <GptUnit path={m.slot} size={slot.size} ctx={ctx} />;
  return <AdsenseUnit client={m.client} slot={m.slot} size={slot.size} ctx={ctx} />;
}

const google = {
  id: "google",
  label: "Ad",
  /** Real Google scripts need consent; with no ids configured only a harmless placeholder renders. */
  canRun: (cfg, consentOk, placement) => !modeOf(cfg, placement || {}) || consentOk,
  render: (slot, ctx) => <GoogleAd slot={slot} ctx={ctx} />,
};
export default google;
