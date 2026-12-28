import { useEffect, useState } from "react";
import { X } from "@phosphor-icons/react";
import { useStore } from "../store/StoreProvider";
import ClampText from "./ClampText";

const KEY = "looq.announcement.dismissed";

export default function AnnouncementBar() {
  const { config } = useStore();
  const text = (config.announcement || "").trim();
  const [dismissed, setDismissed] = useState(() => {
    try { return window.sessionStorage.getItem(KEY) === text; } catch { return false; }
  });
  useEffect(() => {
    try { setDismissed(window.sessionStorage.getItem(KEY) === text); } catch { /* ignore */ }
  }, [text]);
  if (!text || dismissed) return null;
  return (
    <div className="relative bg-ink text-bg" role="region" aria-label="Announcement">
      <div className="mx-auto max-w-[1600px] px-10 py-2 text-center text-caption font-medium leading-5 sm:text-label">
        <ClampText lines={2} buttonClassName="!mt-0 !text-bg hover:!text-bg focus-visible:!ring-bg focus-visible:!ring-offset-ink">{text}</ClampText>
      </div>
      <button
        type="button"
        aria-label="Dismiss announcement"
        onClick={() => {
          try { window.sessionStorage.setItem(KEY, text); } catch { /* ignore */ }
          setDismissed(true);
        }}
        className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 after:absolute after:-inset-2 after:content-[''] place-items-center rounded-pill text-bg/80 transition-colors hover:bg-bg/15 hover:text-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bg"
      >
        <X size={14} weight="bold" aria-hidden="true" />
      </button>
    </div>
  );
}
