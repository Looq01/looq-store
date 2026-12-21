import { useEffect, useState } from "react";
import { Button } from "@looq-store/shared/ui";
import Sheet from "../components/Sheet";
import FilterPanel from "./FilterPanel";
import { api } from "../lib/api";
import { useSWR } from "../lib/swr";
import { CLEAR_PATCH, activeFilterCount, queryKey, toApiQuery } from "../lib/filters";
import useDebounced from "../hooks/useDebounced";

/** Phones: filters in a bottom sheet with a sticky "Apply (N results)" / "Clear all" footer. Edits are drafts until applied. */
export default function FilterSheet({ open, onClose, filters, facets: baseFacets, onApply, money, categoryInfo, categoryHref }) {
  const [draft, setDraft] = useState(filters);
  useEffect(() => { if (open) setDraft(filters); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = toApiQuery(draft, { limit: 1, facets: 1 });
  const key = useDebounced(open ? `sheet:${queryKey(query)}` : "", 300);
  const { data, loading, error } = useSWR(key || null, () => api.products(query), { ttl: 20000, enabled: !!key });
  const total = data?.total;
  const facets = data?.facets || baseFacets;
  const n = activeFilterCount(draft);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filters"
      height="full"
      footer={
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <Button variant="secondary" size="lg" disabled={n === 0} onClick={() => setDraft((d) => ({ ...d, ...CLEAR_PATCH }))}>Clear all</Button>
          <Button size="lg" onClick={() => onApply(draft)} disabled={total === 0}>
            {error ? "Apply" : loading || total === undefined ? "Apply" : total === 0 ? "No results" : `Apply (${total.toLocaleString("en-IN")} ${total === 1 ? "result" : "results"})`}
          </Button>
        </div>
      }
    >
      <div className="px-5 py-4">
        <FilterPanel filters={draft} facets={facets} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} money={money} categoryInfo={categoryInfo} categoryHref={categoryHref} onNavigate={onClose} loading={loading} />
      </div>
    </Sheet>
  );
}
