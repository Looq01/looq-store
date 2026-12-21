import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import useDensity from "../hooks/useDensity";
import ProductCard from "./ProductCard";
import AdSlot from "../ads/AdSlot";

const ALWAYS_RENDER_ROWS = 10; // short lists are not windowed at all

/**
 * Responsive product grid with row windowing: every entry stays in memory, but only rows near the viewport are in the DOM
 * (spacer divs keep the scroll height). Columns come from the CSS grid itself (`--cols`), the row height is measured from
 * the first rendered row. Entries are `{ kind: "p", product }` or `{ kind: "ad", key, index }` (one cell each, so rows stay uniform).
 */
export default function VirtualGrid({ entries, side = false, adContext, onAdCollapse, reveal = false, priorityCount = 5 }) {
  const density = useDensity();
  const wrap = useRef(null);
  const grid = useRef(null);
  const [m, setM] = useState({ cols: 2, rowH: 0, gap: 32 });
  const [range, setRange] = useState([0, 4]);
  const total = entries.length;
  const totalRows = Math.ceil(total / m.cols);
  const windowed = m.rowH > 0 && totalRows > ALWAYS_RENDER_ROWS;
  const stride = m.rowH + m.gap;

  const measure = useCallback(() => {
    const g = grid.current;
    if (!g) return;
    const cs = getComputedStyle(g);
    const cols = Math.max(1, parseInt(cs.getPropertyValue("--cols"), 10) || cs.gridTemplateColumns.split(" ").length || 1);
    const gap = parseFloat(cs.rowGap) || 0;
    const first = g.firstElementChild;
    const rowH = first ? first.getBoundingClientRect().height : 0;
    setM((p) => (p.cols === cols && Math.abs(p.rowH - rowH) < 0.5 && p.gap === gap ? p : { cols, rowH, gap }));
  }, []);

  useLayoutEffect(() => { measure(); }, [measure, entries.length, density, side]);
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; measure(); } });
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  const compute = useCallback(() => {
    const el = wrap.current;
    if (!el || !windowed) return;
    const vh = window.innerHeight;
    const top = el.getBoundingClientRect().top;
    const os = vh * 1.5;
    const s = Math.max(0, Math.floor((-top - os) / stride));
    const e = Math.min(totalRows, Math.ceil((-top + vh + os) / stride));
    setRange((r) => (r[0] === s && r[1] === e ? r : [s, e]));
  }, [windowed, stride, totalRows]);

  useLayoutEffect(() => { compute(); }, [compute]);
  useEffect(() => {
    if (!windowed) return undefined;
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(compute); };
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, [windowed, compute]);

  let startRow = 0;
  let endRow = totalRows;
  if (!m.rowH) endRow = Math.min(totalRows, 4); // first paint: measure with a few rows
  else if (windowed) { startRow = Math.min(range[0], Math.max(0, totalRows - 1)); endRow = Math.max(startRow + 1, Math.min(range[1], totalRows)); }
  const slice = entries.slice(startRow * m.cols, endRow * m.cols);
  const topPad = windowed ? startRow * stride : 0;
  const bottomPad = windowed ? Math.max(0, (totalRows - endRow) * stride) : 0;

  return (
    <div ref={wrap}>
      {topPad > 0 && <div aria-hidden="true" style={{ height: topPad }} />}
      <div ref={grid} data-density={density} className={`ls-grid ${side ? "ls-grid--side" : ""}`}>
        {slice.map((e, k) => {
          const i = startRow * m.cols + k;
          if (e.kind === "ad") {
            return (
              <div key={e.key} className="relative min-w-0">
                <AdSlot placement="listing.infeed" fill index={e.index} context={adContext} onCollapse={() => onAdCollapse?.(e.key)} />
              </div>
            );
          }
          return <ProductCard key={e.product.id} product={e.product} index={i} priority={i < priorityCount} reveal={reveal && i < 12} />;
        })}
      </div>
      {bottomPad > 0 && <div aria-hidden="true" style={{ height: bottomPad }} />}
    </div>
  );
}
