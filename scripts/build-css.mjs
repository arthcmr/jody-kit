// CSS build: dist/tokens.css (copied from src/tokens/tokens.css), dist/styles.css (Tailwind CLI with the preset over
// src), dist/aliases.css (the jd-* compatibility sheet, from scripts/gen-aliases.mjs run through Tailwind with the preset)
// and dist/styles/ (the component CSS files the published preset registers; see tailwind-preset.cjs section 2).
import { spawnSync } from 'node:child_process';
import { cpSync, copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
mkdirSync(dist, { recursive: true });

copyFileSync(join(root, 'src/tokens/tokens.css'), join(dist, 'tokens.css'));

rmSync(join(dist, 'styles'), { recursive: true, force: true });
cpSync(join(root, 'src/styles'), join(dist, 'styles'), {
  recursive: true,
  filter: (src) => !src.endsWith('index.css'),
});

const tw = join(root, 'node_modules/.bin/tailwindcss');
const r = spawnSync(
  tw,
  ['-c', 'tailwind.dist.config.cjs', '-i', 'src/styles/index.css', '-o', 'dist/styles.css', '--minify'],
  {
    cwd: root,
    stdio: 'inherit',
  },
);
if (r.status !== 0) process.exit(r.status ?? 1);

// The alias sheet: `.jd-old { @apply jk-new }` rows, compiled so the output is plain CSS (no Tailwind needed to use it).
const aliasIn = join(dist, 'aliases.input.css');
const g = spawnSync('node', ['scripts/gen-aliases.mjs', '--out', aliasIn], { cwd: root, stdio: 'inherit' });
if (g.status !== 0) process.exit(g.status ?? 1);
const a = spawnSync(tw, ['-c', 'tailwind.dist.config.cjs', '-i', aliasIn, '-o', 'dist/aliases.css', '--minify'], {
  cwd: root,
  stdio: 'inherit',
});
rmSync(aliasIn, { force: true });
if (a.status !== 0) process.exit(a.status ?? 1);
console.log('css: dist/tokens.css, dist/styles.css, dist/aliases.css, dist/styles/');
