import full from './tailwind.config.js';
/** Boot CSS (as jody-app D-22): only first-paint files and the kit's boot subpaths. */
export default {
  ...full,
  content: ['./index.html', './src/{boot,main,App}.{js,jsx}', './node_modules/jody-kit/dist/primitives/Button.js'],
};
