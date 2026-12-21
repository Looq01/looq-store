import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Fixed-row-height virtual list with its own scroll box. Renders only the rows near the viewport.
 * `renderRow(item, index)` must return an element that fills its row. Shrinks to content when short.
 */
export default function VirtualList({ items, rowHeight = 36, maxHeight = 288, overscan = 6, renderRow, itemKey, label, className = "" }) {
  const ref = useRef(null);
  const [top, setTop] = useState(0);
  const total = items.length * rowHeight;
  const height = Math.min(maxHeight, total);
  const onScroll = useCallback((e) => setTop(e.currentTarget.scrollTop), []);

  useEffect(() => { if (ref.current) { ref.current.scrollTop = 0; setTop(0); } }, [items.length === 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = Math.max(0, Math.floor(top / rowHeight) - overscan);
  const end = Math.min(items.length, Math.ceil((top + height) / rowHeight) + overscan);
  const rows = [];
  for (let i = start; i < end; i++) {
    rows.push(
      <div key={itemKey ? itemKey(items[i], i) : i} role="listitem" style={{ position: "absolute", top: i * rowHeight, left: 0, right: 0, height: rowHeight }}>
        {renderRow(items[i], i)}
      </div>
    );
  }
  return (
    <div ref={ref} onScroll={onScroll} role="list" aria-label={label} tabIndex={total > height ? 0 : undefined} style={{ height, overflowY: total > height ? "auto" : "hidden" }} className={`relative overscroll-contain ${className}`}>
      <div style={{ height: total, position: "relative" }}>{rows}</div>
    </div>
  );
}
