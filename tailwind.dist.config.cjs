// Tailwind config for the prebuilt dist/styles.css: the preset over the kit's own source only.
/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('./tailwind-preset.cjs')],
  content: ['./src/**/*.{ts,tsx}', '!./src/**/*.test.{ts,tsx}'],
};
