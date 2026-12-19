import type { Config } from 'tailwindcss';

/** Options for `createPreset`. */
export interface KitPresetOptions {
  /**
   * Register the kit's component CSS (`src/styles/*.css`). Default true. `false` keeps the base layer only (keyframes,
   * animations, global rules): for a boot stylesheet that renders no kit markup, since rules without a class in their
   * selector cannot be dropped by Tailwind's content scan.
   */
  components?: boolean;
}

/** jody-kit Tailwind 3 preset. Use as `presets: [require('jody-kit/tailwind-preset')]`. */
declare const preset: Config & {
  /** The preset with options: `presets: [preset.createPreset({ components: false })]`. */
  createPreset(options?: KitPresetOptions): Config;
};
export = preset;
