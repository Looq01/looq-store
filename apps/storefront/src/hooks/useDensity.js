import { useStore } from "../store/StoreProvider";

export const DENSITIES = ["compact", "comfortable", "spacious"];

/** Grid spacing preference from the storefront config ("comfortable" when missing/invalid). Grids and rails read the CSS var it drives. */
export default function useDensity() {
  const { config } = useStore();
  const d = config?.layout?.density;
  return DENSITIES.includes(d) ? d : "comfortable";
}
