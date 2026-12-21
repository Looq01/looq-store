import { motion, useReducedMotion } from "motion/react";
import { easeOut } from "@looq-store/shared/ui";

/** Fade/slide in once when scrolled into view. */
export default function Reveal({ children, delay = 0, y = 18, className = "", as = "div", ...rest }) {
  const reduced = useReducedMotion();
  const Tag = motion[as] || motion.div;
  return (
    <Tag
      className={className}
      initial={reduced ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -60px 0px" }}
      transition={{ duration: 0.5, delay, ease: easeOut }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
