import { AD_FLUID_HEIGHT, AD_SLOT_SIZES } from "@looq-store/shared";

/** Resolve the slot type + reserved size for a placement on this device. size = null => fluid width, `fluidH` px tall. */
export function resolveSlot(placement, desktop) {
  const type = (desktop ? placement.desktop : placement.mobile) || "responsive";
  const size = AD_SLOT_SIZES[type] ?? null;
  const fluidH = size ? 0 : AD_FLUID_HEIGHT[type] || AD_FLUID_HEIGHT.responsive;
  return { type, size, fluidH, device: desktop ? "desktop" : "mobile", placement };
}

const capKey = (id) => `looq.ads.freq.${id}`;
export function readFreq(id) {
  try { return Number(window.sessionStorage.getItem(capKey(id)) || 0); } catch { return 0; }
}
export function bumpFreq(id) {
  try { window.sessionStorage.setItem(capKey(id), String(readFreq(id) + 1)); } catch { /* ignore */ }
}
