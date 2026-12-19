// The state, attention, plan and heat tokens (tokens.css Part 7): present in both themes, usable as Tailwind classes, and
// readable. Contrast is computed here from the CSS (WCAG 2.1 relative luminance), so a value change that breaks AA fails.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { describe, expect, it } from 'vitest';
import {
  ATTENTION_LEVELS,
  HEAT_STEPS,
  STATE_TONES,
  TYPE_SCALE,
  VIZ_PLAN,
  attentionVar,
  heatVar,
  maxAttention,
  roleOf,
  stateVar,
} from './index';

const css = readFileSync(resolve(__dirname, 'tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Custom properties of every rule whose selector list holds exactly `selector`. Later rules win. */
function varsOf(selector: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sels = m[1]!.split(',').map((s) => s.replace(/\s+/g, ' ').trim());
    if (!sels.includes(selector)) continue;
    for (const d of m[2]!.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(d[1]!, d[2]!.replace(/\s+/g, ' ').trim());
  }
  return out;
}

const LIGHT = varsOf(':root');
const DARK = new Map([...LIGHT, ...varsOf(":root[data-theme='dark']")]);

type Rgb = [number, number, number];

/** Resolves a token to RGB through `var()`, `rgb(var())`, hex and bare channels. */
function rgbOf(name: string, theme: Map<string, string>, depth = 0): Rgb {
  if (depth > 8) throw new Error(`cycle at ${name}`);
  const raw = theme.get(name);
  if (raw === undefined) throw new Error(`${name} is not defined`);
  const alias = /^(?:rgb\()?\s*var\((--[\w-]+)\)\s*\)?$/.exec(raw);
  if (alias) return rgbOf(alias[1]!, theme, depth + 1);
  const hex = /^#([0-9a-f]{6})$/i.exec(raw);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1]!.slice(i, i + 2), 16)) as Rgb;
  const ch = /^(\d+) (\d+) (\d+)$/.exec(raw);
  if (ch) return [Number(ch[1]), Number(ch[2]), Number(ch[3])];
  throw new Error(`cannot read ${name}: ${raw}`);
}

const lum = ([r, g, b]: Rgb): number => {
  const f = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (a: Rgb, b: Rgb): number => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

const THEMES = [
  ['light', LIGHT],
  ['dark', DARK],
] as const;

describe('state tokens', () => {
  it('reads known colours the way WCAG does', () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(contrast([118, 118, 118], [255, 255, 255])).toBeGreaterThan(4.5);
    expect(contrast([119, 119, 119], [255, 255, 255])).toBeLessThan(4.5);
  });

  for (const [theme, vars] of THEMES) {
    describe(theme, () => {
      for (const tone of STATE_TONES) {
        it(`${tone}: ink passes AA on its soft fill, on the panel and on the inner tile; the solid is 3:1 on the panel`, () => {
          const ink = rgbOf(`--state-${tone}-ink`, vars);
          const soft = rgbOf(`--state-${tone}-soft`, vars);
          const solid = rgbOf(`--state-${tone}`, vars);
          const panel = rgbOf('--panel', vars);
          expect(contrast(ink, soft), 'ink on soft').toBeGreaterThanOrEqual(4.5);
          expect(contrast(ink, panel), 'ink on panel').toBeGreaterThanOrEqual(4.5);
          expect(contrast(ink, rgbOf('--panel2', vars)), 'ink on panel2').toBeGreaterThanOrEqual(4.5);
          expect(contrast(solid, panel), 'solid on panel').toBeGreaterThanOrEqual(3);
        });
      }

      it('body text passes AA on every soft fill', () => {
        const ink = rgbOf('--ink', vars);
        for (const tone of STATE_TONES)
          expect(contrast(ink, rgbOf(`--state-${tone}-soft`, vars)), tone).toBeGreaterThanOrEqual(4.5);
      });

      it('attention follows warn and crit, and the plan line is 3:1 on the panel', () => {
        expect(rgbOf('--attention-watch', vars)).toEqual(rgbOf('--state-warn', vars));
        expect(rgbOf('--attention-act', vars)).toEqual(rgbOf('--state-crit', vars));
        expect(contrast(rgbOf('--viz-plan', vars), rgbOf('--panel', vars))).toBeGreaterThanOrEqual(3);
      });

      it('the heat ramp is one direction: each step is further from the panel than the one before', () => {
        const panel = rgbOf('--panel', vars);
        const steps = Array.from({ length: HEAT_STEPS }, (_, i) => contrast(rgbOf(`--heat-${i + 1}`, vars), panel));
        for (let i = 1; i < steps.length; i++) expect(steps[i]!, `step ${i + 1}`).toBeGreaterThan(steps[i - 1]! * 1.15);
        // the strongest step reads as a mark on the panel
        expect(steps[HEAT_STEPS - 1]!).toBeGreaterThanOrEqual(3);
      });

      it('a value written on any heat step passes AA', () => {
        for (let i = 1; i <= HEAT_STEPS; i++)
          expect(
            contrast(rgbOf(`--heat-ink-${i}`, vars), rgbOf(`--heat-${i}`, vars)),
            `step ${i}`,
          ).toBeGreaterThanOrEqual(4.5);
      });
    });
  }

  it('dark sets its own soft fills and ramp, and keeps the aliases that follow the theme', () => {
    const dark = varsOf(":root[data-theme='dark']");
    for (const k of ['--state-warn-soft', '--state-crit-soft', '--state-neutral', '--viz-plan', '--heat-1', '--heat-5'])
      expect(dark.has(k), k).toBe(true);
    // good follows --ok and --ok-soft, which the dark theme already redefines
    expect(LIGHT.get('--state-good')).toBe('var(--ok)');
    expect(rgbOf('--state-good', DARK)).not.toEqual(rgbOf('--state-good', LIGHT));
  });

  it('figure sizes follow the display scale', () => {
    expect(LIGHT.get('--figure-size')).toBe('calc(34px * var(--ts-display, 1))');
    expect(LIGHT.get('--figure-size-sm')).toBe('calc(24px * var(--ts-display, 1))');
    expect(TYPE_SCALE.figure).toEqual({ size: 34, role: 'display' });
    expect(roleOf(34)).toBe('display');
  });
});

describe('state helpers', () => {
  it('name the variables', () => {
    expect(stateVar('crit')).toBe('var(--state-crit)');
    expect(stateVar('warn', 'soft')).toBe('var(--state-warn-soft)');
    expect(stateVar('good', 'ink')).toBe('var(--state-good-ink)');
    expect(attentionVar('calm')).toBeUndefined();
    expect(attentionVar('act')).toBe('var(--attention-act)');
    expect(VIZ_PLAN).toBe('var(--viz-plan)');
  });
  it('pick a heat step for a share and survive bad input', () => {
    expect([0, 0.19, 0.2, 0.5, 0.99, 1, 4, -1, Number.NaN].map(heatVar)).toEqual([
      'var(--heat-1)',
      'var(--heat-1)',
      'var(--heat-2)',
      'var(--heat-3)',
      'var(--heat-5)',
      'var(--heat-5)',
      'var(--heat-5)',
      'var(--heat-1)',
      'var(--heat-1)',
    ]);
  });
  it('roll attention up to the louder level', () => {
    expect(ATTENTION_LEVELS).toEqual(['calm', 'watch', 'act']);
    expect(maxAttention('calm', 'watch')).toBe('watch');
    expect(maxAttention('act', 'watch')).toBe('act');
    expect(maxAttention('calm', 'calm')).toBe('calm');
  });
});

describe('state tokens in the Tailwind preset', () => {
  const require = createRequire(import.meta.url);
  const preset = require(resolve(__dirname, '../../tailwind-preset.cjs'));
  const CLASSES = [
    'bg-state-good',
    'bg-state-warn-soft',
    'text-state-crit-ink',
    'border-state-neutral',
    'bg-state-crit/20',
    'bg-attention-watch',
    'bg-attention-act',
    'bg-heat-1',
    'bg-heat-5',
    'bg-viz-plan',
    'text-figure',
    'text-figure-sm',
  ];
  it('emits the classes and maps them to the variables', async () => {
    const out = (
      await postcss([
        tailwindcss({
          presets: [preset],
          content: [{ raw: CLASSES.join(' '), extension: 'html' }],
          corePlugins: { preflight: false },
        }),
      ]).process('@tailwind utilities;', { from: undefined })
    ).css;
    const esc = (c: string) => '.' + c.replace(/[:/]/g, '\\$&');
    expect(CLASSES.filter((c) => !out.includes(esc(c)))).toEqual([]);
    expect(out).toMatch(/\.bg-state-warn-soft\s*\{[^}]*var\(--state-warn-soft\)/);
    expect(out).toMatch(/\.text-state-crit-ink\s*\{[^}]*var\(--state-crit-ink\)/);
    expect(out).toMatch(/\.bg-state-crit\\\/20\s*\{[^}]*color-mix\(in srgb, var\(--state-crit\) 20%, transparent\)/);
    expect(out).toMatch(/\.bg-attention-act\s*\{[^}]*var\(--attention-act\)/);
    expect(out).toMatch(/\.bg-heat-5\s*\{[^}]*var\(--heat-5\)/);
    expect(out).toMatch(/\.bg-viz-plan\s*\{[^}]*var\(--viz-plan\)/);
    expect(out).toMatch(
      /\.text-figure\s*\{[^}]*font-size:\s*var\(--figure-size\)[^}]*font-weight:\s*var\(--figure-weight\)/,
    );
    expect(out).toMatch(/\.text-figure-sm\s*\{[^}]*font-size:\s*var\(--figure-size-sm\)/);
  });
});
