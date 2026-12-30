/** /favicon.ico of a shop: the icon the app shows in the tab (lib/brand.js), else the platform's default. */
import { DEFAULT_STOREFRONT } from "../../../packages/shared/src/storefront.ts";
import { initialIcon, isIconUrl } from "../src/lib/brand.js";
import { isHex } from "../src/lib/format.js";
import { ok } from "./api.js";
import { absUrl } from "./html.js";

/** An owner's SVG is served from the shop's own origin: opened directly it must not be able to run a script. */
const SAFE = { "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" };
const CACHE = "public, max-age=3600";

function fromDataUrl(url) {
  const m = /^data:(image\/[a-z0-9.+-]+)((?:;[^,;]*)*),([\s\S]*)$/i.exec(url);
  if (!m) return null;
  try {
    const body = /;base64/i.test(m[2]) ? Uint8Array.from(atob(m[3]), (c) => c.charCodeAt(0)) : new TextEncoder().encode(decodeURIComponent(m[3]));
    return new Response(body, { headers: { ...SAFE, "content-type": m[1].toLowerCase(), "cache-control": CACHE } });
  } catch { return null; }
}

/** Order as applyBranding: the owner's tab icon, then the logo, then the shop's initial on its accent colour. */
export async function favicon(ctx, env, url) {
  const sf = await ctx.api("/api/storefront");
  if (ok(sf)) {
    const cfg = sf.data;
    for (const value of [cfg.faviconUrl, cfg.logoUrl]) {
      const icon = String(value || "").trim();
      if (!icon || !isIconUrl(icon)) continue;
      if (icon.startsWith("data:")) {
        const res = fromDataUrl(icon);
        if (res) return res;
      } else {
        const target = absUrl(icon, ctx.origin);
        if (target && target !== `${ctx.origin}/favicon.ico`) return new Response(null, { status: 302, headers: { location: target, "cache-control": CACHE } });
      }
    }
    const res = fromDataUrl(initialIcon(cfg.storeName, isHex(cfg.accent) ? cfg.accent : DEFAULT_STOREFRONT.accent));
    if (res) return res;
  }
  // no shop here, not open yet, or the API did not answer
  const asset = await env.ASSETS.fetch(new Request(new URL("/favicon.svg", url)));
  if (!asset.ok) return new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
  return new Response(asset.body, { headers: { ...SAFE, "content-type": "image/svg+xml", "cache-control": "public, max-age=300" } });
}
