import type { StorybookConfig } from '@storybook/react-vite';
import { kitAliases } from '../scripts/aliases.mjs';

const config: StorybookConfig = {
  stories: ['../stories/**/*.stories.tsx'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-vitest'],
  framework: { name: '@storybook/react-vite', options: {} },
  core: { disableTelemetry: true },
  viteFinal: async (cfg) => {
    cfg.resolve = cfg.resolve || {};
    const existing = cfg.resolve.alias;
    const list = Array.isArray(existing)
      ? existing
      : Object.entries(existing || {}).map(([find, replacement]) => ({ find, replacement }));
    cfg.resolve.alias = [...kitAliases(), ...list];
    cfg.optimizeDeps = { ...(cfg.optimizeDeps || {}), include: [...(cfg.optimizeDeps?.include || []), 'lucide-react'] };
    return cfg;
  },
};
export default config;
