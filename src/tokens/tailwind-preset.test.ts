// Runs Tailwind (PostCSS API) with the kit preset over a fixed class list and snapshots the CSS. A change in the snapshot means
// a class jody-app uses now resolves differently: review it, then update with `vitest -u`.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { beforeAll, describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const preset = require(resolve(__dirname, '../../tailwind-preset.cjs'));

/** Classes jody-app uses from the preset (docs/research/01 section 3.1 census) plus the kit's own keys. */
const CLASSES = [
  // ink, line, paper, status, shadows, radii, mono (the census)
  'text-ink',
  'text-ink-2',
  'text-ink-3',
  'text-ink-4',
  'border-line',
  'border-line-2',
  'bg-paper',
  'bg-paper-2',
  'bg-paper-3',
  'text-loss',
  'text-gain',
  'bg-gain',
  'text-warn',
  'shadow-card',
  'shadow-pop',
  'font-mono',
  'rounded-md',
  'rounded-lg',
  'rounded-xl',
  'rounded-2xl',
  'rounded',
  'rounded-sm',
  'rounded-control',
  'text-2xs',
  'bg-ink/10',
  'bg-paper-2/95',
  'hover:bg-paper-3',
  'dark:bg-paper',
  'bg-black/20',
  // jody family and fonts
  'text-jody',
  'bg-jody-soft',
  'text-jody-ink',
  'bg-jody/20',
  'font-sans',
  'font-hand',
  'font-logo',
  'font-serif',
  // board family
  'bg-panel',
  'bg-panel2',
  'border-pline',
  'bg-chip',
  'text-mute',
  'bg-canvas',
  'text-acc',
  'text-acc-ink',
  'bg-acc-soft',
  'text-ok',
  'bg-ok-soft',
  'bg-inkp',
  'text-danger',
  'text-danger/50',
  'bg-panel/50',
  'bg-viz',
  'text-focus',
  // kit radii, shadows, layers, motion
  'rounded-card',
  'rounded-small',
  'rounded-zone',
  'rounded-sticky',
  'rounded-chrome',
  'rounded-pop',
  'shadow-sh',
  'shadow-card-out',
  'shadow-chrome',
  'z-dock',
  'z-modal',
  'z-context',
  'z-guides',
  'z-link-pill',
  'z-10',
  'z-50',
  'duration-fast',
  'duration-slow',
  'duration-150',
  'ease-jk',
  'ease-glide',
  'ease-out',
  // variants
  'touch:h-10',
  'phone:hidden',
  'mobile:flex',
  'coarse:min-h-11',
  // component and animation classes owned by Foundations (always emitted from the base layer; lab-look and board rules are classless or opt-in)
  'anim-pop',
  'anim-fade-in',
  'jk-panel',
  'jk-glass',
  'jk-round',
  'jk-band',
  'jk-guides',
  'jk-join-slot',
  'jk-drop',
  'jk-substep-fill',
  'jk-google-btn',
  'jk-linkhint',
  'jk-i',
];

const run = async (input: string) =>
  (
    await postcss([
      tailwindcss({
        presets: [preset],
        content: [{ raw: CLASSES.join(' '), extension: 'html' }],
        corePlugins: { preflight: false },
      }),
    ]).process(input, { from: undefined })
  ).css;

let css = ''; // base, components and utilities, for presence checks
let utilities = ''; // utilities only: the snapshot. Component CSS files change as units add classes; the preset's mapping should not.
beforeAll(async () => {
  css = await run('@tailwind base;\n@tailwind components;\n@tailwind utilities;');
  utilities = await run('@tailwind utilities;');
});

describe('tailwind preset', () => {
  it('emits every class in the fixed list', () => {
    const esc = (c: string) => '.' + c.replace(/[:/]/g, '\\$&');
    const missing = CLASSES.filter((c) => !css.includes(esc(c)));
    expect(missing).toEqual([]);
  });

  it('maps the semantic keys to CSS variables', () => {
    expect(css).toMatch(/\.bg-panel\s*\{[^}]*var\(--panel\)/);
    expect(css).toMatch(/\.border-pline\s*\{[^}]*var\(--pline\)/);
    expect(css).toMatch(/\.text-acc-ink\s*\{[^}]*var\(--acc-ink\)/);
    expect(css).toMatch(/\.bg-panel\\\/50\s*\{[^}]*color-mix\(in srgb, var\(--panel\) 50%, transparent\)/);
    expect(css).toMatch(/\.text-danger\s*\{[^}]*rgb\(var\(--danger\)/);
    expect(css).toMatch(/\.z-dock\s*\{\s*z-index:\s*var\(--z-dock\)/);
    expect(css).toMatch(/\.rounded-card\s*\{\s*border-radius:\s*var\(--rad-card\)/);
    expect(css).toMatch(/\.rounded-md\s*\{\s*border-radius:\s*var\(--radius-sm\)/);
    expect(css).toMatch(/\.text-focus\s*\{[^}]*rgb\(var\(--focus\)/);
  });

  it('keeps hover utilities behind (hover: hover)', () => {
    expect(css).toMatch(/@media \(hover: hover\) and \(pointer: fine\)\s*\{\s*\.hover\\:bg-paper-3:hover/);
  });

  it('registers the touch and coarse variants', () => {
    expect(css).toMatch(/@media screen and \(max-width: 767px\), screen and \(pointer: coarse\)/);
    expect(css).toMatch(/@media \(pointer: coarse\)\s*\{\s*\.coarse\\:min-h-11/);
  });

  it('does not clash drawer keyframes', () => {
    expect((css.match(/@keyframes jk-drawer-in\b/g) ?? []).length).toBe(1);
  });

  it('emits the Foundations component, animation and keyframe rules', () => {
    for (const re of [
      /\.anim-pop\s*\{/,
      /\.anim-fade-in\s*\{/,
      /\.jk-panel\s*\{/,
      /\.jk-glass\s*\{/,
      /\.jk-round\s*\{/,
      /\.jk-band\s*\{/,
      /\.jk-guides\s*\{/,
      /\.jk-join-slot\s*\{/,
      /\.jk-drop\s*\{/,
      /\.jk-google-btn\s*\{/,
      /\.jk-linkhint\s*\{/,
      /@keyframes jk-pop-in/,
      /@keyframes jk-dockin/,
      /corner-shape:\s*squircle/,
      /html\[data-cards='lab'\]/,
      /html\[data-jk-shell\]/,
      /::selection/,
    ]) {
      expect(css, String(re)).toMatch(re);
    }
    // every keyframe an anim-* class names exists
    for (const m of css.matchAll(/animation:\s*(jk-[a-z-]+)/g)) expect(css, m[1]).toContain(`@keyframes ${m[1]}`);
  });

  it('matches the utilities snapshot', () => {
    expect(utilities).toMatchSnapshot();
  });

  describe('createPreset({ components: false })', () => {
    const runWith = async (p: unknown, input: string) =>
      (
        await postcss([
          tailwindcss({
            presets: [p as never],
            content: [{ raw: CLASSES.join(' '), extension: 'html' }],
            corePlugins: { preflight: false },
          }),
        ]).process(input, { from: undefined })
      ).css;
    const ALL = '@tailwind base;\n@tailwind components;\n@tailwind utilities;';

    it('is a function on the preset that Tailwind does not see as a config key', () => {
      expect(typeof preset.createPreset).toBe('function');
      expect(Object.keys(preset)).not.toContain('createPreset');
      expect(Object.keys(preset.createPreset())).toEqual(Object.keys(preset));
    });

    it('with no options gives the same CSS as the preset', async () => {
      expect(await runWith(preset.createPreset(), ALL)).toBe(css);
    });

    it('keeps the base layer and the utilities, and drops the component files', async () => {
      const lean = await runWith(preset.createPreset({ components: false }), ALL);
      // base layer: keyframes, the animation classes, global rules
      for (const re of [/@keyframes jk-pop-in/, /\.anim-pop\s*\{/, /::selection/]) expect(lean, String(re)).toMatch(re);
      // utilities are the same mapping
      expect(await runWith(preset.createPreset({ components: false }), '@tailwind utilities;')).toBe(utilities);
      // component files: neither their classes nor their classless rules
      for (const re of [/\.jk-panel\s*\{/, /\.jk-band\s*\{/, /\[data-jk=['"]?board['"]?\]/, /html\[data-cards='lab'\]/])
        expect(lean, String(re)).not.toMatch(re);
      expect(lean.length).toBeLessThan(css.length);
    });
  });
});
