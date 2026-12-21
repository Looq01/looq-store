import { percentOff } from "@looq-store/shared";
import { useStore } from "../store/StoreProvider";

export default function PriceTag({ price, compareAt, currency, size = "md", showOff = true }) {
  const { money } = useStore();
  const off = percentOff(price, compareAt);
  const big = size === "lg";
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${big ? "text-[24px] leading-8" : "text-[14px] leading-[18px]"}`}>
      <span className="font-semibold text-ink">{money(price, currency)}</span>
      {off > 0 && <span className={`${big ? "text-body" : "text-[12px]"} text-ink-muted line-through`}>{money(compareAt, currency)}</span>}
      {off > 0 && showOff && <span className={`${big ? "text-label" : "text-[12px]"} font-semibold text-accent`}>{off}% OFF</span>}
    </p>
  );
}
