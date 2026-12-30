// What the hosted plan costs THIS visitor. The server decides it from the country the request comes from, so no page may carry a
// figure of its own: the prerendered HTML names the plan without one, and the amount appears once the pricing API has answered.
import { useEffect, useState } from "react";
import { API_URL } from "./lib";

let request = null; // one request a page load, shared by everything that shows the price

/** The /api/platform/pricing answer, or null when it can't be had (the next caller tries again). */
export function fetchPricing() {
  if (!request) {
    request = fetch(`${API_URL}/api/platform/pricing`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { const d = j?.data ?? j; return d && typeof d.price === "number" ? d : null; })
      .catch(() => null)
      .then((d) => { if (!d) request = null; return d; });
  }
  return request;
}

export const money = (symbol, v) => `${symbol}${Number.isInteger(v) ? v.toLocaleString("en-IN") : v.toFixed(2)}`;

/** The amount as the server words it ("₹…", "$…"), or "" when unknown. */
export const priceText = (p) => (p ? p.charge?.text || money(p.symbol || "", p.price) : "");

/** null on the server, on the first render and when the API can't be reached. */
export function usePricing() {
  const [pricing, setPricing] = useState(null);
  useEffect(() => {
    let on = true;
    fetchPricing().then((d) => { if (on) setPricing(d); });
    return () => { on = false; };
  }, []);
  return pricing;
}

/** Completes "The hosted plan is …": the visitor's own price, or words that are true in every country. */
export function usePlanPrice() {
  const price = priceText(usePricing());
  return price ? `${price} a month` : "one flat monthly price";
}
