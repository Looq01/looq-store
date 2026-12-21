import Sheet from "../components/Sheet";
import FilterPanel from "./FilterPanel";

/** Phone shell around the shared FilterPanel: bottom sheet, nothing else (no second set of controls). */
export default function FilterSheet({ open, onClose, onApply, ...panel }) {
  return (
    <Sheet open={open} onClose={onClose} title="Filters" height="full">
      {open && <FilterPanel layout="sheet" {...panel} onApply={onApply} onContinue={onClose} onNavigate={onClose} />}
    </Sheet>
  );
}
