import { useEffect, useMemo, useRef, useState } from "react";
import { loadScriptOnce } from "../consent";
import Placeholder from "../Placeholder";

const configured = (cfg, placement) => !!cfg.thirdparty?.enabled && !!String(placement?.thirdpartySnippet || "").trim();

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
  useEffect(() => {
    const url = String(cfg.thirdparty?.scriptUrl || "").trim();
    if (ok && /^https:\/\//i.test(url)) loadScriptOnce(url).catch(() => {});
  }, [ok, cfg.thirdparty?.scriptUrl]);

  const doc = useMemo(() => {
    if (!ok) return "";
    const snippet = String(placement.thirdpartySnippet).split("{{w}}").join(String(w)).split("{{h}}").join(String(h));
    return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body>${snippet}</body></html>`;
  }, [ok, placement.thirdpartySnippet, w, h]);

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
