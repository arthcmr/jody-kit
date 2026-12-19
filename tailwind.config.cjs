// Dev Tailwind config (Storybook and playground): the preset over src, stories and playground.
/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('./tailwind-preset.cjs')],
  content: ['./src/**/*.{ts,tsx}', './stories/**/*.{ts,tsx,mdx}', './.storybook/**/*.{ts,tsx}', './playground/**/*.{ts,tsx,html}'],
};
