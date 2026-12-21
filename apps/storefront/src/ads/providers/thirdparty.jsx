import { useEffect, useMemo, useRef, useState } from "react";
import Placeholder from "../Placeholder";

const configured = (cfg, placement) => !!cfg.thirdparty?.enabled && !!String(placement?.thirdpartySnippet || "").trim();

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** https origin allowed by the owner (Ads > CSP allowlist), entries like https://cdn.net or https://*.cdn.net. */
function hostAllowed(url, allowlist) {
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== "https:") return false;
  return (Array.isArray(allowlist) ? allowlist : []).some((entry) => {
    const m = /^https:\/\/(\*\.)?([a-z0-9.-]+)(?::(\d+))?$/i.exec(String(entry || "").trim());
    if (!m) return false;
    const host = m[2].toLowerCase();
    const okHost = m[1] ? u.hostname.toLowerCase().endsWith(`.${host}`) : u.hostname.toLowerCase() === host;
    return okHost && (!m[3] || m[3] === (u.port || "443"));
  });
}

function ThirdPartyAd({ slot, ctx }) {
  const { placement, size, fluidH } = slot;
  const { cfg, onFill } = ctx;
  const wrap = useRef(null);
  const [measured, setMeasured] = useState(300);
  const ok = configured(cfg, placement);
  const w = size?.w ?? measured;
  const h = size?.h ?? fluidH;

  useEffect(() => { if (!ok) onFill(); }, [ok]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!size && wrap.current) setMeasured(Math.max(120, Math.round(wrap.current.clientWidth))); }, [size]);
  const doc = useMemo(() => {
    if (!ok) return "";
    const snippet = String(placement.thirdpartySnippet).split("{{w}}").join(String(w)).split("{{h}}").join(String(h));
    // The provider script is loaded INSIDE the sandboxed frame (never into the storefront page), https + owner allowlist only.
    const scriptUrl = String(cfg.thirdparty?.scriptUrl || "").trim();
    const script = scriptUrl && hostAllowed(scriptUrl, cfg.cspAllowlist) ? `<script async src="${esc(scriptUrl)}"></script>` : "";
    return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style>${script}</head><body>${snippet}</body></html>`;
  }, [ok, placement.thirdpartySnippet, cfg.thirdparty?.scriptUrl, cfg.cspAllowlist, w, h]);

  if (!ok) return <Placeholder name="Third-party ad slot" slot={slot} />;
  return (
    <div ref={wrap} className="h-full w-full">
      <iframe title="Advertisement" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" srcDoc={doc} width={w} height={h} loading="lazy" referrerPolicy="no-referrer" onLoad={onFill} style={{ border: 0, display: "block", width: size ? w : "100%", height: h }} />
    </div>
  );
}

const thirdparty = {
  id: "thirdparty",
  label: "Ad",
  /** Snippet + script only after consent; an unconfigured slot just shows the placeholder. */
  canRun: (cfg, consentOk, placement) => !configured(cfg, placement) || consentOk,
  render: (slot, ctx) => <ThirdPartyAd slot={slot} ctx={ctx} />,
};
export default thirdparty;
