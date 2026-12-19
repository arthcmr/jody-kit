// Serialize Storybook stories to compact trees.
// Usage: node scripts/figma/run.mjs --port <storybook port> --out scripts/figma/out <story-id>...
// (serve storybook-static with any static server, or use the dev server)
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opts = { port: '6390', out: join(here, 'out'), w: '2400', h: '1400' };
const ids = [];
for (let i = 0; i < argv.length; i++) argv[i].startsWith('--') ? (opts[argv[i].slice(2)] = argv[++i]) : ids.push(argv[i]);
mkdirSync(opts.out, { recursive: true });
const code = readFileSync(join(here, 'inpage.js'), 'utf8');
const browser = await chromium.launch();
try {
  for (const id of ids) {
    const page = await browser.newPage({ viewport: { width: +opts.w, height: +opts.h }, deviceScaleFactor: 1 });
    const url = opts.url || `http://localhost:${opts.port}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story&globals=${encodeURIComponent('motion:reduced')}`;
    await page.goto(url, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => document.querySelector('#storybook-root > *') || document.body.classList.contains('sb-show-errordisplay'), null, { timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    if (opts.mark) {
      await page.evaluate((sel) => {
        let i = 0;
        for (const el of document.querySelectorAll(sel)) {
          const w = document.createElement('div');
          w.style.display = 'contents';
          w.setAttribute('data-fig', el.getAttribute('data-jk-exec') || el.getAttribute('data-jk') || 'Specimen');
          w.setAttribute('data-fig-props', 'N=' + ++i);
          w.setAttribute('data-fig-page', 'Test');
          w.setAttribute('data-fig-group', 'Test');
          el.parentElement.insertBefore(w, el);
          w.appendChild(el);
        }
      }, opts.mark);
      await page.waitForTimeout(300);
    }
    const res = await page.evaluate(code);
    writeFileSync(join(opts.out, id + '.json'), JSON.stringify(res));
    const bytes = JSON.stringify({ S: res.S, D: res.D }).length;
    console.log(id, 'specimens', res.D.length, 'styles', res.S.length, 'bytes', bytes, JSON.stringify(res.stats), res.problems.slice(0, 5).join(' | '));
    if (opts.shot) await page.screenshot({ path: join(opts.out, id + '.png'), fullPage: true });
    await page.close();
  }
} finally {
  await browser.close();
}
