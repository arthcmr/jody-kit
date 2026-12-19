import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { kitSize } from './kit-size-plugin.js';

// Mirrors jody-app/extension/vite.config.js: target chrome120, no modulePreload polyfill, a manifest for the test.
export default defineConfig({
  base: './',
  plugins: [react(), kitSize()],
  server: { port: 6218, strictPort: true },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome120',
    manifest: true,
    modulePreload: { polyfill: false },
  },
});
