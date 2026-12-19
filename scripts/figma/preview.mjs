// Draw serialized trees back as HTML with flexbox standing in for Figma auto-layout, to check the trees before Figma.
// Usage: node preview.mjs out/<id>.json out/<id>-preview.png
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const [, , src, out] = process.argv;
const { S, N, D } = JSON.parse(readFileSync(src, 'utf8'));
const ZC = ['XX', 'XH', 'XF', 'HX', 'HH', 'HF', 'FX', 'FH', 'FF'];
function dec(a) {
  const last = a[a.length - 1];
  const ex = last && typeof last === 'object' && !Array.isArray(last) ? last : null;
  const b = ex ? a.slice(0, -1) : a;
  let n;
  if (b[0] === -1) n = { v: b[2], w: b[3], h: b[4], z: ZC[b[1]] };
  else if (typeof b[2] === 'string') n = { s: b[0], c: b[2], z: ZC[b[1] % 9], tr: b[1] >= 9 ? 1 : 0, w: b[3] };
  else n = { s: b[0], z: ZC[b[1]], k: b[2] ? b[2].map(dec) : undefined, w: b[3] || undefined, h: b[4] || undefined, n: b[5] ? N[b[5] - 1] : undefined };
  return Object.assign(n, ex || {});
}
for (const d of D) d.t = dec(d.t);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const rgba = (h) => (h.length === 9 ? `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${(parseInt(h.slice(7), 16) / 255).toFixed(3)})` : h);
function html(n, parent) {
  const pd = parent ? S[parent.s]?.d : null;
  const css = ['box-sizing:border-box', 'flex:none'];
  const z = n.z || 'XX';
  const abs = n.a || (parent && pd === 'n');
  if (abs) css.push('position:absolute', `left:${n.x}px`, `top:${n.y}px`);
  const mainW = pd === 'h';
  const sizeAxis = (letter, axis, px) => {
    const isMain = (axis === 'w') === mainW;
    if (letter === 'X' || abs) css.push(`${axis === 'w' ? 'width' : 'height'}:${px}px`);
    else if (letter === 'F') css.push(isMain ? 'flex:1 1 0;min-' + (axis === 'w' ? 'width' : 'height') + ':0' : 'align-self:stretch');
  };
  if (n.v !== undefined) {
    css.push(`width:${n.w}px`, `height:${n.h}px`, 'display:block');
    return `<div style="${css.join(';')}">${n.v}</div>`;
  }
  const st = S[n.s];
  if (st.t) {
    if (z[0] === 'X' || abs) css.push(`width:${n.w}px`);
    else if (z[0] === 'F') css.push(mainW ? 'flex:1 1 0;min-width:0' : 'align-self:stretch');
    css.push(`font:${st.it ? 'italic ' : ''}${st.fw} ${st.fs}px/${st.lh}px ${st.ff ? "'JetBrains Mono',monospace" : "'Libre Franklin',sans-serif"}`, `color:${rgba(st.c || '#000')}`);
    if (st.al) css.push(`text-align:${st.al === 'c' ? 'center' : 'right'}`);
    if (st.ls) css.push(`letter-spacing:${st.ls}px`);
    if (n.tr) css.push('white-space:nowrap;overflow:hidden;text-overflow:ellipsis');
    else if (z[0] === 'H' || !/\n/.test(n.c) && n.single) css.push('white-space:nowrap');
    return `<div style="${css.join(';')}">${esc(n.c).replace(/\n/g, '<br>')}</div>`;
  }
  if (n.ro) {
    css.length = 0;
    css.push('box-sizing:border-box', 'position:absolute', `left:${n.x + n.w / 2 - n.ow / 2}px`, `top:${n.y + n.h / 2 - n.oh / 2}px`, `width:${n.ow}px`, `height:${n.oh}px`, `transform:rotate(${n.ro}deg)`);
  } else {
    sizeAxis(z[0], 'w', n.w);
    sizeAxis(z[1], 'h', n.h);
  }
  if (st.d === 'n' || !st.d) css.push('position:' + (abs ? 'absolute' : 'relative'));
  else {
    css.push('display:flex', `flex-direction:${st.d === 'h' ? 'row' : 'column'}`);
    if (!abs) css.push('position:relative');
    if (st.g) css.push(`${st.d === 'h' ? 'column' : 'row'}-gap:${st.g}px`);
    if (st.wr) css.push('flex-wrap:wrap', `${st.d === 'h' ? 'row' : 'column'}-gap:${st.cg || 0}px`, 'align-content:flex-start');
    css.push(`align-items:${{ a: 'flex-start', c: 'center', e: 'flex-end', b: 'baseline', s: 'flex-start' }[st.ai || 's']}`);
    css.push(`justify-content:${{ a: 'flex-start', c: 'center', e: 'flex-end', sb: 'space-between' }[st.jc || 'a']}`);
  }
  if (st.p !== undefined) css.push(`padding:${Array.isArray(st.p) ? st.p.map((x) => x + 'px').join(' ') : st.p + 'px'}`);
  if (st.f) css.push(`background-color:${rgba(st.f)}`);
  if (st.gr) css.push(`background-image:linear-gradient(${st.gr.a}deg,${st.gr.st.map(([c, p]) => `${rgba(c)} ${p * 100}%`).join(',')})`);
  if (st.st) {
    const sw = Array.isArray(st.sw) ? st.sw : [st.sw, st.sw, st.sw, st.sw];
    css.push(`border-style:${st.da ? 'dashed' : 'solid'}`, `border-color:${rgba(st.st)}`, `border-width:${sw.map((x) => x + 'px').join(' ')}`);
  }
  if (st.r !== undefined) css.push(`border-radius:${Array.isArray(st.r) ? st.r.map((x) => x + 'px').join(' ') : st.r + 'px'}`);
  if (st.o !== undefined) css.push(`opacity:${st.o}`);
  if (st.cl) css.push('overflow:hidden');
  if (st.sh) css.push(`box-shadow:${st.sh.map((s) => `${s.i ? 'inset ' : ''}${s.x}px ${s.y}px ${s.b}px ${s.s}px ${rgba(s.c)}`).join(',')}`);
  return `<div style="${css.join(';')}">${(n.k || []).map((k) => html(k, n)).join('')}</div>`;
}
let body = '';
let group = null;
for (const d of D) {
  if (d.group !== group) {
    group = d.group;
    body += `<h2 style="font:600 16px sans-serif;margin:24px 0 8px;clear:both">${esc(d.page)} / ${esc(group)}</h2>`;
  }
  body += `<div style="display:inline-block;vertical-align:top;margin:0 24px 24px 0"><div style="font:11px sans-serif;color:#666;margin-bottom:6px">${esc(d.fig)} · ${esc(d.props)}</div><div style="position:relative;display:inline-block">${html(d.t, null)}</div></div>`;
}
const ff = [400, 500, 600, 700]
  .map((w) => `@font-face{font-family:'Libre Franklin';font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(new URL(`../../node_modules/@fontsource/libre-franklin/files/libre-franklin-latin-${w}-normal.woff2`, import.meta.url)).toString('base64')}) format('woff2')}`)
  .join('');
const doc = `<!doctype html><meta charset="utf-8"><style>${ff}</style><body style="margin:24px;background:#f2f2f2">${body}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 2400, height: 1400 } });
await page.setContent(doc, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log('preview', out);
