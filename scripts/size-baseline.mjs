// Prints a Markdown size table for a built jody-app extension (read-only): every JS and CSS asset, raw and gzip,
// with the boot chunks (scripts, modulepreloads and stylesheets in index.html) marked.
// Usage: node scripts/size-baseline.mjs [../jody-app/extension/dist]   (rewrites docs/size-baseline.md)
// The hand-kept kit budget section after the `<!-- kit-budgets -->` marker in docs/size-baseline.md is carried over.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const dist = resolve(process.argv[2] || join(import.meta.dirname, '../../jody-app/extension/dist'));
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const bootFiles = new Set(
  [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1].slice('assets/'.length)),
);
const read = (f) => readFileSync(join(dist, 'assets', f), 'utf8');
/** Static import closure of a chunk (minified `import{..}from"./x.js"` and `import"./x.js"`; not import()). */
function staticClosure(f, seen = new Set()) {
  if (seen.has(f)) return seen;
  seen.add(f);
  for (const m of read(f).matchAll(/(?:from|import)\s*["']\.\/([\w.-]+\.js)["']/g)) staticClosure(m[1], seen);
  return seen;
}
const bootJsFiles = [...bootFiles].filter((f) => f.endsWith('.js'));
const bootClosure = new Set();
for (const f of bootJsFiles) staticClosure(f, bootClosure);
// First render: what the boot entry dynamically imports (the React app), plus its static imports.
const firstRender = new Set();
for (const f of bootJsFiles)
  for (const m of read(f).matchAll(/import\(\s*["']\.\/([\w.-]+\.js)["']\s*\)/g)) staticClosure(m[1], firstRender);
for (const f of bootClosure) firstRender.delete(f);
const assets = readdirSync(join(dist, 'assets'))
  .filter((f) => /\.(js|css)$/.test(f))
  .map((f) => {
    const buf = readFileSync(join(dist, 'assets', f));
    return {
      f,
      raw: buf.length,
      gz: gzipSync(buf, { level: 9 }).length,
      boot: bootFiles.has(f) || bootClosure.has(f),
      first: firstRender.has(f),
    };
  })
  .sort((a, b) => Number(b.boot) - Number(a.boot) || Number(b.first) - Number(a.first) || b.raw - a.raw);
const kb = (n) => (n / 1024).toFixed(1);
const sum = (list, k) => list.reduce((s, a) => s + a[k], 0);
const boot = assets.filter((a) => a.boot);
const bootJs = boot.filter((a) => a.f.endsWith('.js'));
const bootCss = boot.filter((a) => a.f.endsWith('.css'));
const first = assets.filter((a) => a.first);
const js = assets.filter((a) => a.f.endsWith('.js'));
const css = assets.filter((a) => a.f.endsWith('.css'));
const built = statSync(join(dist, 'index.html')).mtime;

const body = `# Size baseline: jody-app extension build

Measured from \`jody-app/extension/dist\` (read-only, not rebuilt), built ${built.toISOString().slice(0, 10)}. Sizes in KB (1024 bytes); gzip at level 9 with Node zlib. Regenerate with \`node scripts/size-baseline.mjs\` (it rewrites this file and keeps the kit section below).

Boot chunks are the files \`extension/dist/index.html\` loads directly: the entry script, its modulepreloads and the stylesheet. Everything else loads lazily (dynamic imports), the popup or the offscreen document.

## Summary

| Group | Files | Raw KB | Gzip KB |
| :-- | --: | --: | --: |
| Boot JS (entry + modulepreload) | ${bootJs.length} | ${kb(sum(bootJs, 'raw'))} | ${kb(sum(bootJs, 'gz'))} |
| First render JS (React app the boot entry imports, plus its static imports) | ${first.length} | ${kb(sum(first, 'raw'))} | ${kb(sum(first, 'gz'))} |
| Boot + first render JS | ${bootJs.length + first.length} | ${kb(sum(bootJs, 'raw') + sum(first, 'raw'))} | ${kb(sum(bootJs, 'gz') + sum(first, 'gz'))} |
| Boot CSS | ${bootCss.length} | ${kb(sum(bootCss, 'raw'))} | ${kb(sum(bootCss, 'gz'))} |
| All JS | ${js.length} | ${kb(sum(js, 'raw'))} | ${kb(sum(js, 'gz'))} |
| All CSS | ${css.length} | ${kb(sum(css, 'raw'))} | ${kb(sum(css, 'gz'))} |

The app's perf gate allows 120 KB gzip of initial JS. The kit's budgets are in the section below; the kit's share of the boot and first-render JS must fit in the headroom between the boot + first render row and that gate (about 14 KB).

## Every chunk

| File | Load | Raw KB | Gzip KB |
| :-- | :-- | --: | --: |
${assets.map((a) => `| \`${a.f}\` | ${a.boot ? 'boot' : a.first ? 'first render' : 'lazy'} | ${kb(a.raw)} | ${kb(a.gz)} |`).join('\n')}`;
const MARK = '<!-- kit-budgets -->';
const file = join(import.meta.dirname, '../docs/size-baseline.md');
const old = existsSync(file) ? readFileSync(file, 'utf8') : '';
const kept = old.includes(MARK) ? `\n\n${old.slice(old.indexOf(MARK)).trimEnd()}` : '';
writeFileSync(file, `${body}${kept}\n`);
console.log(`size-baseline: wrote docs/size-baseline.md${kept ? ' (kit section kept)' : ''}`);
