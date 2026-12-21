/** Clearly marked stand-in for an unconfigured third-party slot (right size, so the layout is what it will be). */
export default function Placeholder({ name, slot }) {
  const dims = slot.size ? `${slot.size.w}×${slot.size.h}` : "fluid";
  return (
    <div className="grid h-full w-full place-items-center border border-dashed border-ink/30 bg-tile p-2 text-center" role="img" aria-label={`${name} – not configured`}>
      <p className="text-[12px] font-medium leading-4 text-ink-muted">
        {name} – not configured
        <span className="block text-[11px] opacity-80">{slot.type.replace(/_/g, " ")} · {dims}</span>
      </p>
    </div>
  );
}
