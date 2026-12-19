// Adds explicit extensions to relative specifiers in emitted .d.ts files ('./Button' -> './Button.js',
// './dir' -> './dir/index.js', and a bare '..' or '.' that tsc writes for a parent barrel -> '../index.js'), so types
// resolve under node16/nodenext ESM as well as bundlers.
// Source stays extensionless (moduleResolution Bundler); this runs after tsc in `npm run build:types`.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const dist = resolve(import.meta.dirname, '..', 'dist');

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

let changed = 0;
for (const file of walk(dist).filter((f) => f.endsWith('.d.ts'))) {
  const text = readFileSync(file, 'utf8');
  const out = text.replace(/(from\s+|import\s*\(\s*|import\s+)(['"])(\.{1,2}(?:\/[^'"]*)?)\2/g, (m, pre, q, spec) => {
    if (/\.(js|mjs|cjs|json|css)$/.test(spec)) return m;
    const abs = resolve(dirname(file), spec);
    if (existsSync(`${abs}.d.ts`)) return `${pre}${q}${spec}.js${q}`;
    if (existsSync(join(abs, 'index.d.ts'))) return `${pre}${q}${spec}/index.js${q}`;
    return m;
  });
  if (out !== text) {
    writeFileSync(file, out);
    changed++;
  }
}
console.log(`fix-dts: ${changed} file(s) updated`);
