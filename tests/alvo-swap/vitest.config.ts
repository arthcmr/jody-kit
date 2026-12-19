// Runs the alvo swap fixtures as unit tests: npx vitest run --config tests/alvo-swap/vitest.config.ts
// (The root config's unit project includes src/ and fixtures/ only; see the report for the one-line include change.)
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { kitAliases } from '../../scripts/aliases.mjs';

const root = resolve(import.meta.dirname, '../..');

export default defineConfig({
  root,
  plugins: [react()],
  resolve: { alias: kitAliases() },
  test: {
    name: 'alvo-swap',
    environment: 'jsdom',
    include: ['tests/alvo-swap/**/*.test.{ts,tsx}'],
    setupFiles: [resolve(root, 'vitest.setup.ts')],
  },
});
