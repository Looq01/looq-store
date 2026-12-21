import preset from "@looq-store/core/tailwind-preset";

/** @type {import('tailwindcss').Config} */
export default {
  presets: [preset],
  content: ["./index.html", "./src/**/*.{js,jsx}", "../core/src/**/*.{js,jsx,ts,tsx}"],
};
