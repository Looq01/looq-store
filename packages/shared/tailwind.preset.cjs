// looq design tokens as a Tailwind preset. CSS-variable colours keep opacity modifiers working (bg-surface/90).
const mix = (name) => `color-mix(in srgb, var(--ls-${name}) calc(<alpha-value> * 100%), transparent)`;
// Status colours: the fallback is what every app gets; one that needs more contrast sets --ls-<name> (the admin does).
const status = (name, fallback) => `color-mix(in srgb, var(--ls-${name}, ${fallback}) calc(<alpha-value> * 100%), transparent)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      fontFamily: { inter: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"] },
      borderRadius: { tile: "var(--ls-r-tile, 10px)", card: "var(--ls-r-card, 14px)", sheet: "28px", pill: "999px" },
      fontSize: {
        display: ["2rem", { lineHeight: "2.25rem", letterSpacing: "-0.02em", fontWeight: "800" }],
        "display-lg": ["3rem", { lineHeight: "3.25rem", letterSpacing: "-0.02em", fontWeight: "800" }],
        title: ["1.25rem", { lineHeight: "1.625rem", fontWeight: "600" }],
        body: ["0.9375rem", { lineHeight: "1.375rem", fontWeight: "400" }],
        label: ["0.8125rem", { lineHeight: "1.125rem", fontWeight: "500" }],
        caption: ["0.75rem", { lineHeight: "1rem", fontWeight: "400" }],
      },
      boxShadow: { float: "0 8px 30px rgba(0,0,0,.08)" },
      transitionTimingFunction: { "ls-out": "cubic-bezier(0.22, 1, 0.36, 1)" },
      colors: {
        bg: mix("bg"),
        surface: mix("surface"),
        tile: mix("tile"),
        ink: mix("ink"),
        "ink-muted": mix("ink-muted"),
        muted: mix("ink-muted"),
        border: mix("border"),
        // The admin's own brand colour. It defaults to ink (see styles.css), so the storefront -
        // which overrides --ls-accent with each merchant's chosen colour - is untouched. Only the
        // admin sets --ls-primary to yellow, in apps/admin/src/admin.css.
        primary: mix("primary"),
        "primary-ink": mix("primary-ink"),
        "primary-hover": mix("primary-hover"),
        "primary-soft": mix("primary-soft"),
        "primary-wash": mix("primary-wash"),
        skeleton: mix("skeleton"),
        accent: mix("accent"),
        "accent-ink": mix("accent-ink"),
        "accent-strong": mix("accent-strong"),
        "accent-soft": mix("accent-soft"),
        success: status("success", "#256A42"),   // was #2F7D4F: 4.18:1 on its tint, under AA
        warning: status("warning", "#9A4D00"),   // was #B7791F: 3.25:1 on its tint, and read as brand yellow
        danger: status("danger", "#C0392B"),
      },
      keyframes: {
        shimmer: { "0%": { backgroundPosition: "-1000px 0" }, "100%": { backgroundPosition: "1000px 0" } },
        fadeInUp: { "0%": { opacity: "0", transform: "translateY(20px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        marquee: { "0%": { transform: "translateX(0)" }, "100%": { transform: "translateX(-50%)" } },
      },
      animation: {
        shimmer: "shimmer 2s infinite linear",
        "fade-in-up": "fadeInUp 0.6s ease-out forwards",
        marquee: "marquee 30s linear infinite",
      },
    },
  },
  plugins: [],
};
