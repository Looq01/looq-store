import { useStore } from "../store/StoreProvider";

/**
 * The "Powered by looq" badge. The ONE place it is rendered from (Footer, order summary page).
 * Shown whenever the server has not set `whiteLabel: true`; the wording is fixed here and is not read from any config text.
 */
export default function PoweredBy({ className = "" }) {
  const { config } = useStore();
  if (config.whiteLabel === true) return null;
  return (
    <a href="https://looqstore.com/?ref=badge" target="_blank" rel="noopener" className={`ls-tap inline-flex items-center gap-1.5 text-caption text-ink-muted hover:text-ink ${className}`} data-looq-badge="">
      <span aria-hidden="true" className="grid h-4 w-4 place-items-center rounded-[5px] bg-ink text-[10px] font-extrabold leading-none text-bg">l</span>
      <span>Powered by <b className="font-semibold text-ink">looq</b></span>
    </a>
  );
}
