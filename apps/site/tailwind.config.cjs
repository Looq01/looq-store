const path = require("path");

/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require("@looq-store/shared/tailwind-preset")],
  content: [
    path.join(__dirname, "index.html"),
    path.join(__dirname, "src/**/*.{js,jsx}"),
    path.join(__dirname, "../../packages/shared/src/**/*.{js,jsx,ts,tsx}"),
  ],
};
