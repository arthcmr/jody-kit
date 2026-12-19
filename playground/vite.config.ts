import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { kitAliases } from '../scripts/aliases.mjs';

// The playground: a small app built only from public `jody-kit/<subpath>` imports, resolved to src.
const here = import.meta.dirname;
export default defineConfig({
  root: here,
  base: './',
  plugins: [react()],
  resolve: { alias: kitAliases() },
  css: { postcss: resolve(here, '..') },
  server: { port: 6210, strictPort: true },
  preview: { port: 6211, strictPort: true },
  build: { outDir: resolve(here, '../playground-dist'), emptyOutDir: true, target: 'chrome120' },
});
