import { Fragment } from "react";
import { isExternal, safeUrl, tokenize } from "./text.js";

/** Renders the tiny inline markup (**bold**, [text](url), [^n]) as React elements. Input is never treated as HTML: React escapes every text node. */
export default function Inline({ text, sources = [] }) {
  return tokenize(text).map((k, i) => {
    if (k.t === "bold") return <strong key={i} className="font-semibold text-ink">{k.v}</strong>;
    if (k.t === "cite") {
      const s = sources[k.n - 1];
      if (!s) return <span key={i}>[{k.n}]</span>;
      return <sup key={i} className="ml-0.5 text-[0.7em] font-semibold"><a href={`#source-${k.n}`} aria-label={`Source ${k.n}: ${s.label}`} className="text-accent-strong no-underline hover:underline">[{k.n}]</a></sup>;
    }
    if (k.t === "link") {
      const url = safeUrl(k.url);
      if (!url) return <span key={i}>{k.v}</span>;
      const ext = isExternal(url);
      return <a key={i} href={url} className="font-medium text-ink underline decoration-accent/50 underline-offset-[3px] hover:decoration-accent" {...(ext ? { target: "_blank", rel: "noopener" } : {})}>{k.v}</a>;
    }
    return <span key={i}>{k.v}</span>;
  });
}
