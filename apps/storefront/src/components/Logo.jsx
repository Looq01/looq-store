import { Link } from "react-router-dom";
import { Img } from "@looq-store/shared/ui";
import { useStore } from "../store/StoreProvider";

/** Logo image when configured, otherwise a wordmark. */
export default function Logo({ className = "", height = "h-8" }) {
  const { config } = useStore();
  return (
    <Link to="/" aria-label={`${config.storeName} home`} className={`inline-flex min-h-11 shrink-0 items-center rounded-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 ${className}`}>
      {config.logoUrl ? (
        <span className={`block ${height} w-auto`}>
          <Img src={config.logoUrl} alt={config.storeName} ratio={null} fit="contain" className={`!bg-transparent ${height} !w-auto min-w-[2rem]`} imgClassName="!h-full !w-auto" priority />
        </span>
      ) : (
        <span className="max-w-[13rem] truncate text-[18px] font-extrabold tracking-[-0.03em] text-ink sm:max-w-[16rem] sm:text-[20px]">{config.storeName}</span>
      )}
    </Link>
  );
}
