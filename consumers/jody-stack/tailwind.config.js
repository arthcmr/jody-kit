import kitPreset from 'jody-kit/tailwind-preset';
/** Full config, as jody-app's tailwind.config.js (with jody-kit in place of the old preset). */
export default {
  presets: [kitPreset],
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{js,jsx}', './node_modules/jody-kit/dist/**/*.js'],
};
