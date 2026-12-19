// Pack serialized stories into use_figma call files of at most BUDGET characters each.
// Usage: node scripts/figma/chunk.mjs <out dir> <calls dir> <story id>...
// BUDGET=<chars per call, default 46000; 34000 copied most reliably>; PUSHED=<json list of "Page|Set" already in Figma> keeps only new sets and sets flagged for a redo.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { wrap } from './wrap.mjs';
const [, , outDir, callsDir, ...ids] = process.argv;
const BUDGET = Number(process.env.BUDGET || 46000);
mkdirSync(callsDir, { recursive: true });

const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const LOADER = "const AF=Object.getPrototypeOf(async function(){}).constructor;const g=(k)=>figma.root.getSharedPluginData('jody_kit',k);const L=await new AF('figma',g('lib1')+'\\n'+g('lib2'))(figma);";
// units: one component set each
const units = [];
for (const id of ids) {
  const { S, N, D } = JSON.parse(readFileSync(join(outDir, id + '.json'), 'utf8'));
  for (const d of D) {
    const fixed = d._a;
    delete d._a;
    let u = units.find((x) => x.page === d.page && x.group === d.group && x.fig === d.fig);
    if (!u) units.push((u = { page: d.page, group: d.group, fig: d.fig, items: [] }));
    u.items.push({ d, S, N });
    if (fixed) u.fixed = true;
  }
}
if (process.env.PUSHED) {
  const pushed = new Set(JSON.parse(readFileSync(process.env.PUSHED, 'utf8')));
  const before = units.length;
  const redo = units.filter((u) => pushed.has(u.page + '|' + u.fig) && u.fixed);
  writeFileSync(join(callsDir, 'redo.json'), JSON.stringify(redo.map((u) => ({ page: u.page, group: u.group, fig: u.fig })), null, 1));
  for (let i = units.length - 1; i >= 0; i--) if (pushed.has(units[i].page + '|' + units[i].fig) && !units[i].fixed) units.splice(i, 1);
  console.log('units', before, '->', units.length, 'redo', redo.length);
}
const isText = (a) => a[0] !== -1 && typeof a[2] === 'string';
function build(us) {
  const S = [],
    SI = new Map(),
    N = [];
  const sx = (st) => {
    const k = JSON.stringify(st);
    if (!SI.has(k)) {
      SI.set(k, S.length);
      S.push(st);
    }
    return SI.get(k);
  };
  const nx = (name) => {
    let i = N.indexOf(name);
    if (i < 0) i = N.push(name) - 1;
    return i + 1;
  };
  const re = (a, S0, N0) => {
    if (a[0] === -1) return a;
    const b = a.slice();
    b[0] = sx(S0[a[0]]);
    if (!isText(a)) {
      if (Array.isArray(a[2])) b[2] = a[2].map((k) => re(k, S0, N0));
      if (typeof a[5] === 'number' && a[5] > 0) b[5] = nx(N0[a[5] - 1]);
    }
    return b;
  };
  const D = [];
  for (const u of us) for (const it of u.items) D.push({ ...it.d, t: re(it.d.t, it.S, it.N) });
  // repeated subtrees
  const count = new Map();
  const walk = (a) => {
    const k = JSON.stringify(a);
    if (k.length >= 90) count.set(k, (count.get(k) || 0) + 1);
    if (a[0] !== -1 && !isText(a) && Array.isArray(a[2])) a[2].forEach(walk);
  };
  D.forEach((d) => walk(d.t));
  const TT = [],
    TI = new Map();
  const sub = (a, top) => {
    const k = JSON.stringify(a);
    if (!top && (count.get(k) || 0) >= 2) {
      if (!TI.has(k)) {
        TI.set(k, TT.length);
        TT.push(a);
      }
      return ['$', TI.get(k)];
    }
    if (a[0] !== -1 && !isText(a) && Array.isArray(a[2])) {
      const b = a.slice();
      b[2] = a[2].map((x) => sub(x, false));
      return b;
    }
    return a;
  };
  for (const d of D) d.t = sub(d.t, true);
  // flat preorder lists: no nested brackets to lose when the text is copied
  const flat = (a, out) => {
    if (a[0] === '$' || a[0] === -1 || isText(a)) out.push(a);
    else {
      const kids = Array.isArray(a[2]) ? a[2] : [];
      const b = a.slice();
      if (b.length > 2 || kids.length) b[2] = kids.length;
      out.push(b);
      kids.forEach((k) => flat(k, out));
    }
    return out;
  };
  for (const d of D) d.t = flat(d.t, []);
  for (let i = 0; i < TT.length; i++) TT[i] = flat(TT[i], []);
  const H = hash(JSON.stringify([S, N, D, TT]));
  const code = `const H=${H};const S=${JSON.stringify(S)};const N=${JSON.stringify(N)};const TT=${JSON.stringify(TT)};const D=${JSON.stringify(D)};${LOADER}return await L.run(S,N,D,H,TT);`;
  return { code: wrap(code, 500, 900).replace(/[\u0080-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')), sets: us.map((u) => u.fig), n: D.length };
}
const chunks = [];
let cur = [];
const flush = () => {
  if (cur.length) chunks.push(build(cur));
  cur = [];
};
for (const u of units) {
  if (cur.length && cur[0].page !== u.page) flush();
  const trial = build([...cur, u]);
  if (trial.code.length > BUDGET && cur.length) {
    flush();
    cur = [u];
    const one = build(cur);
    if (one.code.length > BUDGET) console.error('TOO BIG', u.fig, one.code.length);
  } else cur.push(u);
}
flush();
const manifest = [];
chunks.forEach((c, i) => {
  const name = String(i + 10).padStart(2, '0') + '-data.js';
  writeFileSync(join(callsDir, name), c.code);
  manifest.push({ file: name, chars: c.code.length, specimens: c.n, sets: c.sets, page: undefined });
});
writeFileSync(join(callsDir, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log('chunks', chunks.length, 'total chars', chunks.reduce((a, c) => a + c.code.length, 0), 'max', Math.max(...chunks.map((c) => c.code.length)));
console.log(manifest.map((m) => `${m.file} ${m.chars} ${m.specimens} ${m.sets.join(' | ').slice(0, 90)}`).join('\n'));
