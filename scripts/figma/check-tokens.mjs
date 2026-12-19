#!/usr/bin/env node
// Self-check for export-tokens.mjs. Usage: node check-tokens.mjs [kitPath]
// Re-reads tokens.css with an independent, simpler scan and asserts: every custom property declared in tokens.css is exactly one of
// a variable, an effect style or an unresolved entry; names are unique; no ALL_SCOPES; colours are 0..1 with alpha; Light and Dark present.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const kit = path.resolve(process.argv[2] ?? path.join(HERE, '../..'));
const css = fs.readFileSync(path.join(kit, 'src/tokens/tokens.css'), 'utf8');
const json = JSON.parse(fs.readFileSync(path.join(HERE, 'generated/tokens.json'), 'utf8'));

// strip comments and quoted strings (url('data:...') holds ; and -- characters), then find `--name:` declarations
const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/'[^']*'/g, "''").replace(/"[^"]*"/g, '""');
const declared = new Set();
let depth = 0, buf = '';
for (const ch of stripped) {
  if (ch === '{') { depth++; buf = ''; continue; }
  if (ch === '}') { depth--; buf = ''; continue; }
  if (ch === ';') { const m = /^\s*(--[\w-]+)\s*:/.exec(buf); if (m && depth > 0) declared.add(m[1]); buf = ''; continue; }
  buf += ch;
}
// a last declaration without a trailing semicolon
const tail = /(--[\w-]+)\s*:[^;{}]*\}/g; for (const m of stripped.matchAll(tail)) declared.add(m[1]);

const inTokens = (x) => !x.source || x.source === 'src/tokens/tokens.css';
const vars = json.collections.flatMap((c) => c.variables.map((v) => ({ ...v, collection: c.name })));
const varCss = vars.filter((v) => v.css && inTokens(v));
const styleCss = json.effectStyles.filter(inTokens);
const unres = json.unresolved.filter(inTokens);

const errors = [];
const assert = (ok, msg) => { if (!ok) errors.push(msg); };
const seen = new Map();
for (const [kind, list] of [['variable', varCss], ['effect style', styleCss], ['unresolved', unres]]) {
  for (const x of list) { if (seen.has(x.css)) errors.push(`${x.css} is both a ${seen.get(x.css)} and a ${kind}`); seen.set(x.css, kind); }
}
const total = varCss.length + styleCss.length + unres.length;
assert(declared.size === total, `count mismatch: tokens.css declares ${declared.size}; variables ${varCss.length} + style-backed ${styleCss.length} + unresolved ${unres.length} = ${total}`);
for (const d of declared) assert(seen.has(d), `${d} is declared in tokens.css but is missing from the export`);
for (const s of seen.keys()) assert(declared.has(s), `${s} is in the export but not declared in tokens.css`);

const names = new Set();
for (const v of vars) {
  const key = `${v.collection}:${v.name}`;
  assert(!names.has(key), `duplicate variable name ${key}`); names.add(key);
  assert(!/^\/|\/$|\/\//.test(v.name), `bad name ${v.name}`);
  assert(Array.isArray(v.scopes) && !v.scopes.includes('ALL_SCOPES'), `${v.name}: scopes must be an explicit list, never ALL_SCOPES`);
  const coll = json.collections.find((c) => c.name === v.collection);
  for (const m of coll.modes) assert(v.values[m] !== undefined, `${v.name}: no value for mode ${m}`);
  if (v.collection === 'Layer') assert(v.scopes.length === 0, `${v.name}: Layer variables must have empty scopes`);
  for (const val of Object.values(v.values)) {
    if (v.type === 'COLOR') for (const k of ['r', 'g', 'b', 'a']) assert(typeof val[k] === 'number' && val[k] >= 0 && val[k] <= 1, `${v.name}: colour channel ${k} out of 0..1`);
    if (v.type === 'FLOAT') assert(typeof val === 'number' && Number.isFinite(val), `${v.name}: FLOAT value is not a number`);
    if (v.type === 'STRING') assert(typeof val === 'string' && val.length > 0, `${v.name}: empty STRING`);
  }
}
for (const need of ['Color', 'Size', 'Layer']) assert(json.collections.some((c) => c.name === need), `collection ${need} missing`);
assert(json.collections.find((c) => c.name === 'Color').modes.join() === 'Light,Dark', 'Color modes must be Light, Dark');
const sn = new Set();
for (const s of [...json.effectStyles, ...json.textStyles]) { assert(!sn.has(s.name), `duplicate style name ${s.name}`); sn.add(s.name); }
for (const e of json.effectStyles) assert(e.modes?.Light?.length && e.modes?.Dark?.length, `${e.name}: missing Light/Dark layers`);
assert(Array.isArray(json.variants), 'variants key missing');

console.log(`tokens.css declares ${declared.size} custom properties`);
console.log(`  variables ${varCss.length} + style-backed ${styleCss.length} + unresolved ${unres.length} = ${total}`);
console.log(`  (also exported from src/styles and the preset: ${vars.length - varCss.length} variables, ${json.effectStyles.length - styleCss.length} effect styles, ${json.unresolved.length - unres.length} unresolved)`);
if (errors.length) { console.error(`FAIL (${errors.length})`); for (const e of errors) console.error('  - ' + e); process.exit(1); }
console.log('OK');
