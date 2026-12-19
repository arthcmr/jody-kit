// Parity between tokens.css and jody-app's own CSS: every custom property the app defines on :root, :root[data-theme='dark']
// and the data-accent / data-canvas variants exists in tokens.css with the same value. Skipped when jody-app is not on disk.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const APP = resolve(__dirname, '../../../jody-app/extension/src/newtab');
const APP_FILES = [resolve(APP, 'generated/kit-tokens.css'), resolve(APP, 'styles.css')];
const KIT_FILE = resolve(__dirname, 'tokens.css');

/** Deliberate differences, with the reason. Anything else must match exactly. */
const INTENTIONAL: Record<string, string> = {
  '--focus': 'follows the accent (D-31 says so; the app never overrode the kit ink ring)',
};

type Defs = Map<string, Map<string, string>>; // selector -> prop -> value

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Collects custom property declarations of every rule whose selector starts with :root (nested @layer/@media allowed). */
export function parseRootVars(css: string): Defs {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;]*;/g, '');
  const out: Defs = new Map();
  const walk = (text: string) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf('{', i);
      if (open < 0) break;
      const head = norm(text.slice(i, open));
      let depth = 1;
      let j = open + 1;
      while (j < text.length && depth > 0) {
        if (text[j] === '{') depth++;
        else if (text[j] === '}') depth--;
        j++;
      }
      const body = text.slice(open + 1, j - 1);
      if (head.startsWith('@')) walk(body);
      else if (head.startsWith(':root')) {
        for (const sel of head.split(',').map((s) => norm(s))) {
          if (!/^:root(\[[^\]]+\])*$/.test(sel)) continue; // `:root .x` and the like are not token blocks
          const props = out.get(sel) ?? new Map<string, string>();
          for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);?/g)) props.set(m[1]!, norm(m[2]!));
          if (props.size) out.set(sel, props);
        }
      }
      i = j;
    }
  };
  walk(src);
  return out;
}

const merge = (files: string[]): Defs => {
  const all: Defs = new Map();
  for (const f of files) {
    for (const [sel, props] of parseRootVars(readFileSync(f, 'utf8'))) {
      const into = all.get(sel) ?? new Map<string, string>();
      for (const [k, v] of props) into.set(k, v);
      all.set(sel, into);
    }
  }
  return all;
};

const present = APP_FILES.every(existsSync);

describe('parseRootVars', () => {
  it('reads :root blocks inside @layer and ignores comments', () => {
    const d = parseRootVars(
      "@layer base { :root { --a: 1; /* x: y; */ --b: calc(1px + 2px); } :root[data-theme='dark'] { --a: 2 } } .x { --c: 3 }",
    );
    expect(d.get(':root')?.get('--a')).toBe('1');
    expect(d.get(':root')?.get('--b')).toBe('calc(1px + 2px)');
    expect(d.get(":root[data-theme='dark']")?.get('--a')).toBe('2');
    expect(d.size).toBe(2);
  });
});

describe.skipIf(!present)('tokens.css matches jody-app', () => {
  const app = present ? merge(APP_FILES) : new Map();
  const kit = merge([KIT_FILE]);

  it('parses a plausible number of app tokens', () => {
    let n = 0;
    for (const p of app.values()) n += p.size;
    expect(n).toBeGreaterThan(150);
    for (const sel of [
      ':root',
      ":root[data-theme='dark']",
      ":root[data-accent='orange']",
      ":root[data-canvas='warm']",
    ]) {
      expect(kit.has(sel), sel).toBe(true);
    }
  });

  for (const [sel, props] of app) {
    it(`every property of ${sel} exists with the same value`, () => {
      const mine = kit.get(sel);
      expect(mine, `selector ${sel} missing in tokens.css`).toBeDefined();
      const wrong: string[] = [];
      for (const [prop, value] of props) {
        if (prop in INTENTIONAL) continue;
        const got = mine!.get(prop);
        if (got === undefined) wrong.push(`${prop} missing (app: ${value})`);
        else if (got.toLowerCase() !== value.toLowerCase()) wrong.push(`${prop}: kit "${got}" vs app "${value}"`);
      }
      expect(wrong).toEqual([]);
    });
  }

  it('lists the lab card look variables', () => {
    const root = kit.get(':root')!;
    for (const k of [
      '--rad-card',
      '--rad-small',
      '--rad-zone',
      '--rad-sticky',
      '--rad-chrome',
      '--rad-pop',
      '--card-pad',
      '--card-in',
      '--card-out',
      '--chrome-out',
      '--sh-y',
      '--sh-blur',
      '--sh-a',
      '--sh-k',
      '--in-outline',
      '--in-scale',
      '--in-tilt',
      '--fade-h',
      '--hint-k',
      '--ts-small',
      '--ts-body',
      '--ts-title',
      '--ts-display',
      '--ts-sticky',
    ]) {
      expect(root.has(k), k).toBe(true);
    }
  });
});

describe('kit additions', () => {
  const kit = merge([KIT_FILE]);
  it('defines focus, danger, serif, motion and the z ladder', () => {
    const root = kit.get(':root')!;
    expect(root.get('--focus')).toBe('var(--jody)');
    expect(kit.get(":root[data-theme='dark']")!.get('--focus')).toBe('var(--jody)');
    for (const k of [
      '--danger',
      '--font-serif',
      '--dur-fast',
      '--dur',
      '--dur-slow',
      '--dur-mode',
      '--ease-out',
      '--z-dock',
      '--z-context',
      '--z-guides',
      '--z-link-pill',
    ])
      expect(root.has(k), k).toBe(true);
    expect(root.get('--dur-fast')).toBe('120ms');
    expect(root.get('--dur-mode')).toBe('380ms');
  });
  it('defines the handles layers, the carried layer, the grip, Jody marks and the select cursor', () => {
    const root = kit.get(':root')!;
    expect(root.get('--z-handles')).toBe('54');
    expect(root.get('--z-handles-dock')).toBe('59');
    expect(root.get('--z-carried')).toBe('5600');
    expect(root.get('--grip')).toBe('#c9c9c9');
    for (let i = 1; i <= 6; i++) expect(root.has(`--jody-rainbow-${i}`), String(i)).toBe(true);
    expect(root.get('--jody-arrow-a')).toBe('#ff7e29');
    expect(root.get('--jody-arrow-b')).toBe('#fff53a');
    const cur = root.get('--cursor-select')!;
    expect(cur).toMatch(/^url\(["']data:image\/svg\+xml,.+["']\) 9 9, crosshair$/);
    expect(cur).not.toMatch(/c2pa|metadata/i);
  });
  it('keeps the z ladder in ascending order for chrome', () => {
    const root = kit.get(':root')!;
    const chrome = [
      '--z-hint',
      '--z-plan',
      '--z-list',
      '--z-logo',
      '--z-handles',
      '--z-cursor',
      '--z-sidebar',
      '--z-bar',
      '--z-dock-slot',
      '--z-dock',
      '--z-chrome',
      '--z-chrome-panel',
      '--z-pages',
      '--z-topbar',
      '--z-chat',
      '--z-popover',
      '--z-music',
      '--z-history',
      '--z-menu',
      '--z-overlay',
      '--z-overlay-top',
      '--z-modal',
      '--z-context',
    ].map((k) => Number(root.get(k)));
    expect(chrome).toEqual([...chrome].sort((a, b) => a - b));
  });
});
