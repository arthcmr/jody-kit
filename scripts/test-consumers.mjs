// Consumer test (docs/06 section 7): build the kit, npm pack it, and for each app in consumers/ copy it to a temp
// folder, install the tarball, build, serve with the extension CSP and run a Playwright smoke. Then assert on the
// installed tree and the built output.
//
// Usage: node scripts/test-consumers.mjs [jody-stack|react19-ts|no-tailwind ...] [--keep] [--no-build]
//   --keep      leave the temp folders (path printed) for inspection
//   --no-build  reuse the current dist/ (skips `npm run build`)
// Every alvo symbol must be exported (strict). The full usage check is `npm run check:alvo-swap`.
//
// EXTEND: later modules add to REQUIRED_EXPORTS, ALVO_SYMBOLS, BOOT_CSS_MUST_HAVE and SMOKE steps below.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { bannedHits } from './banned.mjs';

const root = resolve(import.meta.dirname, '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const argv = process.argv.slice(2);
const keep = argv.includes('--keep');
const noBuild = argv.includes('--no-build');
const only = argv.filter((a) => !a.startsWith('--'));

// ---- lists (extend as modules land) -------------------------------------------------------------------------------
/** Exports that must exist per subpath (checked by importing the installed package in Node). */
const REQUIRED_EXPORTS = {
  'jody-kit/primitives': ['Button'],
  'jody-kit/tokens': ['applyTheme', 'resolveTheme', 'watchSystemTheme'],
  'jody-kit/fixtures': ['createRng'],
  // JK-69: the executive cards and their fixtures are their own subpaths, out of jody-kit/widgets and jody-kit/fixtures
  'jody-kit/exec': ['ExecCard', 'ExecHostProvider', 'execWidgets', 'EXEC_CARDS'],
  'jody-kit/fixtures/exec': ['execBoard', 'execBriefingBoard', 'execHost', 'execData'],
};
/** The 11 symbols jody-app imports from alvo-kit today (docs/05 section 1), by their jody-kit subpath. */
const ALVO_SYMBOLS = {
  'jody-kit/primitives': ['Button', 'Input', 'Select', 'Toggle', 'Tabs', 'Badge', 'Spinner'],
  'jody-kit/overlays': ['Modal', 'Confirm', 'useOverlayLayer'],
  'jody-kit/shortcuts': ['CommandBar'],
};
/** jody-app's perf gate: initial JS under 120 KB gzip (docs/02 section 5, docs/size-baseline.md). */
const INITIAL_JS_BUDGET_GZIP = 120 * 1024;
/**
 * What the kit may add to the boot and first-render JS: the gate minus what the app's boot + first render weigh today
 * ("Boot + first render JS" gzip in docs/size-baseline.md, about 106 KB, so about 14 KB). Read from the doc so the two
 * cannot drift. The assertion counts only jody-kit's own code (kit-size.json, written by consumers/jody-stack).
 */
const APP_FIRST_RENDER_GZIP = (() => {
  const m = readFileSync(join(root, 'docs/size-baseline.md'), 'utf8').match(
    /\|\s*Boot \+ first render JS\s*\|[^|]*\|[^|]*\|\s*([\d.]+)\s*\|/,
  );
  if (!m) throw new Error('docs/size-baseline.md: "Boot + first render JS" row not found');
  return Number(m[1]) * 1024;
})();
const KIT_BOOT_HEADROOM_GZIP = INITIAL_JS_BUDGET_GZIP - APP_FIRST_RENDER_GZIP;
/** Strings the jody-stack boot CSS must contain (tokens, preset base classes, boot kit components). */
const BOOT_CSS_MUST_HAVE = ['--paper', '--jody', '--canvas', '.focus-ring', '.tap', '.jk-btn-primary'];
/** A class used only by the lazy chunk: present in the full CSS, absent from the boot CSS (two-config split). */
const LAZY_ONLY_CLASS = '.tracking-\\[0\\.123em\\]';
/** Prebuilt styles.css must carry these (no-tailwind). */
const STYLES_CSS_MUST_HAVE = ['.jk-btn-primary', '.jk-btn-ink', '.focus-ring', '.tap', '.rounded-control'];
/** The no-tailwind consumer also imports jody-kit/aliases.css: the jd-* compatibility sheet must reach its CSS. */
const ALIASES_CSS_MUST_HAVE = ['.jd-i{'];
const CSP = "script-src 'self'; object-src 'self'";

const CONSUMERS = [
  { name: 'jody-stack', port: 6218, tailwind: true, noTypescript: true, lazy: true },
  { name: 'react19-ts', port: 6219, tailwind: true, react: 19, typescript: true },
  { name: 'no-tailwind', port: 6220, tailwind: false },
].filter((c) => !only.length || only.includes(c.name));

// ---- helpers -------------------------------------------------------------------------------------------------------
const failures = [];
const pending = [];
const log = (...a) => console.log(...a);
const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
function check(ok, what) {
  log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
  return ok;
}
function run(cmd, args, cwd, { quiet = false } = {}) {
  log(`\n$ ${cmd} ${args.join(' ')}   (${cwd})`);
  const r = spawnSync(cmd, args, { cwd, stdio: quiet ? 'pipe' : 'inherit', encoding: 'utf8', env: process.env });
  return r.status === 0;
}
function npmQuery(cwd, selector) {
  try {
    return JSON.parse(
      execFileSync('npm', ['query', selector], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }),
    );
  } catch {
    return null;
  }
}
function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const jsSubpaths = Object.entries(pkg.exports)
  .filter(([, v]) => typeof v === 'object' && v.import)
  .map(([k]) => `jody-kit${k.slice(1)}`);

/** Static import closure of a manifest chunk. */
function closure(manifest, key, seen = new Set()) {
  if (seen.has(key)) return seen;
  seen.add(key);
  for (const imp of manifest[key]?.imports ?? []) closure(manifest, imp, seen);
  return seen;
}
const gz = (dir, file) => gzipSync(readFileSync(join(dir, 'dist', file))).length;

// ---- 1. build and pack ---------------------------------------------------------------------------------------------
if (!noBuild && !run('npm', ['run', 'build'], root)) process.exit(1);
const work = join(tmpdir(), 'jody-kit-consumers');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
const packed = JSON.parse(
  execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', work], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }),
)[0];
const tarball = join(work, packed.filename);
log(`packed ${packed.filename}: ${kb(packed.size)}, ${packed.entryCount} files`);
check(
  !packed.files.some((f) => /^(src|stories|playground|e2e|consumers)\//.test(f.path)),
  'tarball ships only dist and the preset',
);

// ---- 2. each consumer ----------------------------------------------------------------------------------------------
const browser = await chromium.launch();
for (const c of CONSUMERS) {
  log(`\n===== ${c.name} =====`);
  const dir = join(work, c.name);
  cpSync(join(root, 'consumers', c.name), dir, {
    recursive: true,
    filter: (p) => !/node_modules|[/\\]dist$/.test(p),
  });
  const appPkgFile = join(dir, 'package.json');
  const appPkg = JSON.parse(readFileSync(appPkgFile, 'utf8'));
  appPkg.dependencies = { ...appPkg.dependencies, 'jody-kit': `file:${tarball}` };
  writeFileSync(appPkgFile, JSON.stringify(appPkg, null, 2));

  // Every JS subpath, imported from one generated file that the app loads lazily (jody-stack) or that we build in.
  // TypeScript consumers get a .ts file that `tsc` checks (types of every subpath resolve); the others a .js chunk.
  writeFileSync(
    join(dir, 'src', c.typescript ? 'subpaths.gen.ts' : 'subpaths.gen.js'),
    jsSubpaths.map((s, i) => `export * as s${i} from '${s}';`).join('\n') + '\n',
  );

  if (!check(run('npm', ['install', '--no-audit', '--no-fund'], dir), `${c.name}: npm install`)) continue;

  // Installed tree
  check(run('npm', ['ls', '--all'], dir, { quiet: true }), `${c.name}: npm ls (no missing or invalid peers)`);
  for (const name of ['react', 'react-dom', 'lucide-react']) {
    const hits = npmQuery(dir, `#${name}`);
    if (name === 'lucide-react' && !hits?.length) continue;
    check(
      hits?.length === 1,
      `${c.name}: one copy of ${name} (found ${hits?.map((h) => `${h.version}@${h.location}`).join(', ')})`,
    );
  }
  for (const name of ['alvo-kit', 'recharts'])
    check(npmQuery(dir, `#${name}`)?.length === 0, `${c.name}: no ${name} installed`);
  const reactVersion = JSON.parse(readFileSync(join(dir, 'node_modules/react/package.json'), 'utf8')).version;
  log(`  react ${reactVersion}`);
  if (c.react === 19) check(reactVersion.startsWith('19.'), `${c.name}: React 19 installed`);
  if (c.noTypescript) {
    check(
      !appPkg.devDependencies?.typescript && !appPkg.dependencies?.typescript,
      `${c.name}: no typescript dependency`,
    );
    check(!readdirSync(dir).some((f) => /^tsconfig/.test(f)), `${c.name}: no tsconfig`);
  }

  // Installed kit: banned APIs
  const kitDist = join(dir, 'node_modules/jody-kit/dist');
  const banned = walk(kitDist)
    .filter((f) => f.endsWith('.js'))
    .flatMap((f) =>
      bannedHits(readFileSync(f, 'utf8'), f.slice(kitDist.length + 1)).map(
        (w) => `${f.slice(kitDist.length + 1)}: ${w}`,
      ),
    );
  check(banned.length === 0, `${c.name}: no banned APIs in installed jody-kit/dist ${banned.join('; ')}`);

  // Every subpath resolves and imports in Node; required exports and alvo symbols exist
  const probe = `
    const subs = ${JSON.stringify(jsSubpaths)};
    const out = {};
    for (const s of subs) { try { out[s] = Object.keys(await import(s)); } catch (e) { out[s] = 'ERROR: ' + e.message; } }
    console.log(JSON.stringify(out));`;
  const probeRes = spawnSync('node', ['--input-type=module', '-e', probe], { cwd: dir, encoding: 'utf8' });
  let exportsBySub = {};
  try {
    exportsBySub = JSON.parse(probeRes.stdout.trim().split('\n').pop());
  } catch {
    log(probeRes.stderr);
  }
  // three is an optional peer: without it, jody-kit/media/model must fail on exactly that missing package and nothing else.
  const hasThree = existsSync(join(dir, 'node_modules/three/package.json'));
  const optionalMiss = ([k, v]) => !hasThree && k === 'jody-kit/media/model' && /Cannot find package 'three'/.test(v);
  const broken = Object.entries(exportsBySub).filter(([, v]) => typeof v === 'string');
  check(
    Object.keys(exportsBySub).length === jsSubpaths.length && broken.filter((e) => !optionalMiss(e)).length === 0,
    `${c.name}: all ${jsSubpaths.length} JS subpaths import in Node ${broken.map(([k, v]) => `${k} ${v}`).join('; ')}`,
  );
  if (!hasThree)
    check(
      broken.filter(optionalMiss).length === 1,
      `${c.name}: media/model asks only for the optional peer three, which is not installed`,
    );
  for (const [sub, names] of Object.entries(REQUIRED_EXPORTS)) {
    const missing = names.filter((n) => !(exportsBySub[sub] || []).includes(n));
    check(
      missing.length === 0,
      `${c.name}: ${sub} exports ${names.join(', ')}${missing.length ? ` (missing ${missing})` : ''}`,
    );
  }
  if (c.name === 'jody-stack') {
    const missing = Object.entries(ALVO_SYMBOLS).flatMap(([sub, names]) =>
      names.filter((n) => !(exportsBySub[sub] || []).includes(n)).map((n) => `${sub}:${n}`),
    );
    const have = 11 - missing.length;
    check(missing.length === 0, `alvo symbols: ${have}/11 exported ${missing.join(', ')}`);
    // the preset loads (ESM config import through the CJS export)
    check(
      run(
        'node',
        [
          '--input-type=module',
          '-e',
          "const p=(await import('jody-kit/tailwind-preset')).default; if(!p.theme?.extend?.colors?.jody) process.exit(1)",
        ],
        dir,
        { quiet: true },
      ),
      `${c.name}: tailwind preset loads with jody colors`,
    );
  }

  // Build
  if (!check(run('npm', ['run', 'build'], dir), `${c.name}: build`)) continue;
  const manifest = JSON.parse(readFileSync(join(dir, 'dist/.vite/manifest.json'), 'utf8'));
  const entryKey = Object.keys(manifest).find((k) => manifest[k].isEntry);
  const distText = walk(join(dir, 'dist'))
    .filter((f) => f.endsWith('.js'))
    .map((f) => readFileSync(f, 'utf8'));
  check(
    !distText.some((t) => /(?<![\w.$])eval\s*\(|\bnew\s+Function\s*\(/.test(t)),
    `${c.name}: built JS has no eval or new Function`,
  );

  const cssOf = (keys) =>
    [...new Set(keys.flatMap((k) => manifest[k]?.css ?? []))]
      .map((f) => readFileSync(join(dir, 'dist', f), 'utf8'))
      .join('\n');
  if (c.lazy) {
    const boot = closure(manifest, entryKey);
    const bootGz = [...boot].reduce((s, k) => s + gz(dir, manifest[k].file), 0);
    // The boot entry paints, then dynamically imports the React app (main.jsx): that import is the first render.
    const first = new Set(boot);
    for (const k of manifest[entryKey].dynamicImports ?? []) closure(manifest, k, first);
    const firstGz = [...first].reduce((s, k) => s + gz(dir, manifest[k].file), 0);
    log(`  info boot entry JS ${kb(bootGz)} gzip; first render (boot + main) ${kb(firstGz)} gzip`);
    check(
      firstGz <= INITIAL_JS_BUDGET_GZIP,
      `${c.name}: initial JS ${kb(firstGz)} gzip within ${kb(INITIAL_JS_BUDGET_GZIP)}`,
    );
    // The kit's own code in the boot entry and first render must fit the app's boot headroom.
    const kitSizes = JSON.parse(readFileSync(join(dir, 'dist/kit-size.json'), 'utf8'));
    const kitBoot = [...boot].reduce((n, k) => n + (kitSizes[manifest[k].file]?.gzip ?? 0), 0);
    const kitFirst = [...first].reduce((n, k) => n + (kitSizes[manifest[k].file]?.gzip ?? 0), 0);
    log(
      `  info kit code in the boot entry ${kb(kitBoot)} gzip; in boot + first render ${kb(kitFirst)} gzip (headroom ${kb(KIT_BOOT_HEADROOM_GZIP)})`,
    );
    check(kitFirst > 0, `${c.name}: kit-size.json attributes kit code to the initial chunks`);
    check(
      kitFirst <= KIT_BOOT_HEADROOM_GZIP,
      `${c.name}: kit code in initial JS ${kb(kitFirst)} gzip within the app's boot headroom ${kb(KIT_BOOT_HEADROOM_GZIP)}`,
    );
    check(kitBoot <= 2 * 1024, `${c.name}: kit code in the boot entry ${kb(kitBoot)} gzip within 2.0 kB`);
    check(
      Boolean(manifest['src/BoardSmoke.jsx']?.isDynamicEntry) && !first.has('src/BoardSmoke.jsx'),
      `${c.name}: FullBoard chunk is lazy`,
    );
    const lazyKey = 'src/Lazy.jsx';
    check(
      Boolean(manifest[lazyKey]?.isDynamicEntry) && !first.has(lazyKey),
      `${c.name}: lazy chunk is separate from the initial JS`,
    );
    check(
      Boolean(manifest['src/subpaths.gen.js']?.isDynamicEntry) && !first.has('src/subpaths.gen.js'),
      `${c.name}: all-subpaths chunk is lazy`,
    );
    const bootCss = cssOf([...boot]);
    const lazyCss = cssOf([lazyKey]);
    for (const needle of BOOT_CSS_MUST_HAVE) check(bootCss.includes(needle), `${c.name}: boot CSS has ${needle}`);
    check(
      !bootCss.includes(LAZY_ONLY_CLASS),
      `${c.name}: boot CSS has no lazy-only class (boot config content is respected)`,
    );
    check(lazyCss.includes(LAZY_ONLY_CLASS), `${c.name}: full CSS has the lazy-only class`);
  } else {
    const css = cssOf(Object.keys(manifest));
    const needles = c.tailwind
      ? BOOT_CSS_MUST_HAVE
      : [...STYLES_CSS_MUST_HAVE, ...ALIASES_CSS_MUST_HAVE, '--paper', '--jody'];
    for (const needle of needles) check(css.includes(needle), `${c.name}: CSS has ${needle}`);
    if (!c.tailwind) check(npmQuery(dir, '#tailwindcss')?.length === 0, `${c.name}: no tailwindcss installed`);
  }

  // Serve with the extension CSP and smoke test in Chromium
  const server = spawn('node', [join(root, 'scripts/serve.mjs'), join(dir, 'dist'), String(c.port)], {
    env: { ...process.env, SERVE_CSP: CSP },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((r) => server.stdout.once('data', r));
  const origin = `http://localhost:${c.port}`;
  const page = await browser.newPage();
  const errors = [];
  const foreign = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => !r.url().startsWith(origin) && !r.url().startsWith('data:') && foreign.push(r.url()));
  try {
    await page.goto(`${origin}/`);
    await page.locator('[data-app="ready"]').waitFor({ timeout: 10_000 });
    const primary = page.locator('[data-jk="button"][data-variant="primary"]').first();
    await primary.click();
    check((await primary.textContent())?.includes('Clicked 1') ?? false, `${c.name}: Button renders and clicks`);
    const bg = await primary.evaluate((el) => getComputedStyle(el).backgroundColor);
    check(bg !== 'rgba(0, 0, 0, 0)' && bg !== '', `${c.name}: Button is styled (background ${bg})`);
    await page.getByRole('button', { name: 'Toggle theme' }).click();
    check((await page.locator('html').getAttribute('data-theme')) === 'dark', `${c.name}: dark mode switches`);
    if (c.lazy) {
      await page.getByRole('button', { name: 'Load more' }).click();
      await page.locator('[data-lazy="loaded"]').waitFor({ timeout: 10_000 });
      check(true, `${c.name}: lazy chunk loads`);
      const n = await page.evaluate(async () => (await window.__jkLoadSubpaths()).length);
      check(n === 1, `${c.name}: all-subpaths chunk loads in the browser`);
      // Headless FullBoard smoke: every kit widget registered, a few items, no console errors.
      await page.getByRole('button', { name: 'Open board' }).click();
      await page.locator('[data-board-smoke="loaded"] [data-jk="board"]').waitFor({ timeout: 15_000 });
      await page.waitForFunction(
        () => document.querySelectorAll('[data-board-smoke] [data-jk="board-item"]').length >= 4,
        null,
        { timeout: 15_000 },
      );
      const placed = await page.locator('[data-board-smoke] [data-jk="board-item"]').count();
      check(placed >= 4, `${c.name}: FullBoard with allWidgets renders ${placed} items`);
      check(
        (await page.locator('[data-board-smoke] [data-jk="handles"]').count()) > 0,
        `${c.name}: FullBoard draws the handles overlay`,
      );
      // The overlay injects its own stylesheet (src/board/handles/css.ts). Under the extension CSP it must still apply:
      // a blocked inline style would leave the sheet without rules and the overlay unstyled.
      const sheetRules = await page.evaluate(() => {
        const el = document.querySelector('[data-board-smoke] style[data-jk-part="css"]');
        return el && el.sheet ? el.sheet.cssRules.length : 0;
      });
      check(sheetRules > 0, `${c.name}: handles overlay stylesheet applies under the extension CSP (${sheetRules} rules)`);
      await page.waitForTimeout(500);
    }
    check(errors.length === 0, `${c.name}: no console errors or CSP violations ${errors.join(' | ')}`);
    check(foreign.length === 0, `${c.name}: no network requests outside the app ${foreign.join(', ')}`);
  } catch (e) {
    check(false, `${c.name}: smoke ${e.message.split('\n')[0]}`);
  } finally {
    await page.close();
    server.kill();
  }
}
await browser.close();

if (!keep) rmSync(work, { recursive: true, force: true });
else log(`\nkept ${work}`);
if (pending.length) log(`\nPending (not failures yet):\n - ${pending.join('\n - ')}`);
log(failures.length ? `\nFAILED (${failures.length}):\n - ${failures.join('\n - ')}` : '\nAll consumer checks passed.');
process.exit(failures.length ? 1 : 0);
