import { motion, useReducedMotion } from "motion/react";
import { spring, press } from "./tokens";
import Tooltip from "./Tooltip";

const variants = {
  ghost: "bg-transparent text-ink hover:bg-tile",
  solid: "bg-tile text-ink hover:opacity-80",
  inverse: "bg-ink text-bg hover:opacity-90",
};
// Below lg an invisible ::after stretches the hit area of the smaller sizes to 44px; the visible size is unchanged.
const sizes = { sm: "h-8 w-8 max-lg:after:absolute max-lg:after:-inset-1.5", md: "h-10 w-10 max-lg:after:absolute max-lg:after:-inset-0.5", lg: "h-12 w-12" };

/** Round icon-only button. `label` is required (aria-label + tooltip). `badge` renders a small count dot. */
export default function IconButton({
  icon: Icon,
  label,
  variant = "ghost",
  size = "md",
  badge = 0,
  disabled = false,
  disabledReason,
  tooltip = true,
  className = "",
  onClick,
  type = "button",
  ...rest
}) {
  const reduced = useReducedMotion();
  const btn = (
    <motion.button
      type={type}
      aria-label={label}
      aria-disabled={disabled || undefined}
      onClick={(e) => (disabled ? e.preventDefault() : onClick?.(e))}
      whileTap={disabled || reduced ? undefined : press}
      transition={spring}
      className={`relative inline-grid shrink-0 place-items-center rounded-pill transition-colors
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-bg
        ${disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer"}
        ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      <Icon size={size === "sm" ? 18 : 22} aria-hidden="true" />
      {badge > 0 && (
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-pill bg-accent px-1 font-inter text-[10px] font-semibold leading-[18px] text-accent-ink"
        >
          {badge > 9 ? "9+" : badge}
        </span>
      )}
    </motion.button>
  );
  const tip = disabled && disabledReason ? disabledReason : tooltip ? label : null;
  return tip ? <Tooltip text={tip} side="bottom">{btn}</Tooltip> : btn;
}
