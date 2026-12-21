import preset from "@looq-store/shared/tailwind-preset";

/** @type {import('tailwindcss').Config} */
export default {
  presets: [preset],
  content: ["./index.html", "./src/**/*.{js,jsx}", "../../packages/shared/src/**/*.{js,jsx,ts,tsx}"],
};
