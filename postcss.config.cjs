// Used by Storybook and the playground (dev only). The dist CSS is built by scripts/build-css.mjs.
const path = require('node:path');
module.exports = {
  plugins: { tailwindcss: { config: path.join(__dirname, 'tailwind.config.cjs') }, autoprefixer: {} },
};
