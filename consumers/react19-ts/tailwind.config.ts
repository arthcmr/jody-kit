import type { Config } from 'tailwindcss';
import kitPreset from 'jody-kit/tailwind-preset';

export default {
  presets: [kitPreset],
  content: ['./index.html', './src/**/*.{ts,tsx}', './node_modules/jody-kit/dist/**/*.js'],
} satisfies Config;
