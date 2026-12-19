// Screenshot a story (or any URL) with Playwright Chromium and print the PNG path.
// Usage:
//   node scripts/shot.mjs <story-id> [--theme dark] [--accent orange] [--canvas warm] [--w 800] [--h 600]
//                                    [--out path.png] [--port 6206] [--full]
//   node scripts/shot.mjs --url http://localhost:6210/ [--w 1440] [--h 900] [--out path.png]
// Story id format: "<title kebab>--<export kebab>", e.g. primitives-button--variants.
// Default output: $TMPDIR/jody-kit-shots/<id>[-dark].png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const opts = {};
const positional = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--full') opts.full = true;
  else if (a.startsWith('--')) opts[a.slice(2)] = argv[++i];
  else positional.push(a);
}
const id = positional[0];
if (!id && !opts.url) {
  console.error('Usage: node scripts/shot.mjs <story-id> [--theme dark] [--w 800] [--h 600] [--out file.png] [--port 6206] | --url <url>');
  process.exit(1);
}

const w = Number(opts.w || (opts.url ? 1440 : 800));
const h = Number(opts.h || (opts.url ? 900 : 600));
const globals = ['theme', 'accent', 'canvas', 'motion'].filter((k) => opts[k]).map((k) => `${k}:${opts[k]}`);
const url =
  opts.url ||
  `http://localhost:${opts.port || 6206}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story${globals.length ? `&globals=${encodeURIComponent(globals.join(';'))}` : ''}`;

const slug = (opts.url ? opts.url.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '-') : id) + (opts.theme && opts.theme !== 'light' ? `-${opts.theme}` : '');
const out = resolve(opts.out || join(tmpdir(), 'jody-kit-shots', `${slug.replace(/-+$/, '')}.png`));
mkdirSync(dirname(out), { recursive: true });

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const res = await page.goto(url, { waitUntil: 'load', timeout: 30_000 });
  if (!res || !res.ok()) throw new Error(`HTTP ${res?.status()} for ${url}. Is the server running?`);
  if (!opts.url) {
    // Storybook marks the root once the story has rendered; errors show in #error-message.
    await page.waitForFunction(
      () => document.querySelector('#storybook-root > *') || document.body.classList.contains('sb-show-errordisplay'),
      null,
      { timeout: 30_000 },
    );
    if (await page.evaluate(() => document.body.classList.contains('sb-show-errordisplay'))) {
      throw new Error(`Story failed to render: ${await page.locator('#error-message').innerText().catch(() => '')}`);
    }
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  await page.screenshot({ path: out, fullPage: Boolean(opts.full) });
  if (errors.length) console.warn(`page errors:\n  ${errors.join('\n  ')}`);
  console.log(out);
} catch (e) {
  console.error(`shot failed: ${e.message}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
