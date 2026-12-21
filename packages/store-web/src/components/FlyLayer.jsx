import { useEffect } from "react";
import { motion } from "motion/react";
import StoreImg from "./StoreImg";
import { useStore } from "../store/StoreProvider";

/** Little product thumbnails that fly to the cart icon on add-to-cart. */
export default function FlyLayer() {
  const { flights, endFlight } = useStore();
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[10010] overflow-hidden">
      {flights.map((f) => <Flight key={f.id} f={f} done={() => endFlight(f.id)} />)}
    </div>
  );
}

function Flight({ f, done }) {
  // the header exists twice (desktop + compact product header); fly to whichever is on screen
  const t = [...document.querySelectorAll("[data-cart-target]")].map((n) => n.getBoundingClientRect()).find((r) => r.width > 0 && r.height > 0);
  const size = 64;
  const skip = !t || t.bottom < 0;
  useEffect(() => { if (skip) done(); }, [skip]); // eslint-disable-line react-hooks/exhaustive-deps
  if (skip) return null;
  return (
    <motion.div
      className="absolute left-0 top-0 overflow-hidden rounded-pill border-2 border-surface bg-tile shadow-float"
      style={{ width: size, height: size }}
      initial={{ x: f.x - size / 2, y: f.y - size / 2, scale: 1, opacity: 1 }}
      animate={{ x: t.left + t.width / 2 - size / 2, y: t.top + t.height / 2 - size / 2, scale: 0.2, opacity: 0.5 }}
      transition={{ duration: 0.75, ease: [0.5, 0, 0.75, 0] }}
      onAnimationComplete={done}
    >
      <StoreImg src={f.image} alt="" ratio={null} maxWidth={64} sizes="64px" priority />
    </motion.div>
  );
}
