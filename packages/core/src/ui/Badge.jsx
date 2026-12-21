/** Small label. Sponsored placements must always render a visible "Sponsored" badge. */
export default function Badge({ children, tone = "light", className = "" }) {
  const tones = {
    light: "bg-surface/95 text-ink border border-border",
    accent: "bg-accent text-accent-ink",
    dark: "bg-ink text-bg",
  };
  return (
    <span className={`inline-flex max-w-[8rem] items-center truncate rounded-pill px-2 py-0.5 font-inter text-caption font-medium ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}
