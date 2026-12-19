#!/usr/bin/env node
// Export jody-kit design tokens to tokens.json (Figma variables + styles) and tokens.md (audit tables).
// Usage: node scripts/figma/export-tokens.mjs [kitPath]      (default: this repo)
// Plain Node 22, no dependencies. Reads only; writes tokens.json and tokens.md next to this script.
//
// Sources:
//   src/tokens/tokens.css     every custom property -> a variable, an effect style, or `unresolved` (contract: nothing dropped)
//   src/styles/**/*.css       custom properties declared on :root / html / .jk-chart (viz-2..6, avatar, minimap ...) are exported too,
//                             tagged with their `source`; component-scoped ones (declared inside .jk-foo rules) are only counted
//   tailwind-preset.cjs       require()d: font families, radii, shadows, zIndex, colours (cross-checked against the CSS) and fontSize
//   src/tokens/typeScale.ts   named type scale (the preset only has `2xs`); parsed with a regex
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(process.argv[2] ?? path.join(HERE, '../..'));
const OUT_JSON = path.join(HERE, 'generated/tokens.json');
const OUT_MD = path.join(HERE, 'generated/tokens.md');
const TOKENS_CSS = path.join(KIT, 'src/tokens/tokens.css');
const rnd = (x) => Math.round(x * 1e6) / 1e6;

// ======================================================================================================================
// 1. CSS parser (rules, declarations, comments, line numbers). No at-rule support beyond skipping their bodies.
// ======================================================================================================================
function parseCss(text, source) {
  const lineStarts = [0];
  for (let k = 0; k < text.length; k++) if (text[k] === '\n') lineStarts.push(k + 1);
  const lineOf = (off) => {
    let lo = 0, hi = lineStarts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lineStarts[mid] <= off) lo = mid; else hi = mid - 1; }
    return lo + 1;
  };
  const n = text.length;
  let i = 0;
  let comment = null; // pending standalone comment {text}
  let section = null;
  const rules = [];
  const skippedAt = []; // custom properties inside at-rules (not exported)

  function skipWs() {
    let nl = 0;
    while (i < n && /\s/.test(text[i])) { if (text[i] === '\n') nl++; i++; }
    if (nl >= 2) comment = null; // a blank line ends a comment's reach
  }
  function readComment() {
    const end = text.indexOf('*/', i + 2);
    const body = text.slice(i + 2, end < 0 ? n : end).replace(/\s*\n\s*/g, ' ').trim();
    i = end < 0 ? n : end + 2;
    return body;
  }
  // read up to a top-level { ; or }, honouring quotes, parens and comments; returns terminator
  function readPrelude() {
    const start = i;
    let depth = 0, q = null, out = '';
    while (i < n) {
      const c = text[i];
      if (q) { out += c; if (c === '\\') { out += text[i + 1] ?? ''; i += 2; continue; } if (c === q) q = null; i++; continue; }
      if (c === '/' && text[i + 1] === '*') { readComment(); continue; }
      if (c === '"' || c === "'") { q = c; out += c; i++; continue; }
      if (c === '(') depth++;
      if (c === ')') depth--;
      if (depth <= 0 && (c === '{' || c === ';' || c === '}')) return { text: out.trim(), term: c, start };
      out += c; i++;
    }
    return { text: out.trim(), term: null, start };
  }

  function parseBlock(rule, inAt) {
    while (i < n) {
      skipWs();
      if (i >= n) return;
      if (text.startsWith('/*', i)) {
        const body = readComment();
        if (body.startsWith('----')) { section = body.replace(/^-+\s*/, '').replace(/\s*-+$/, '').trim(); comment = null; }
        else comment = body;
        continue;
      }
      if (text[i] === '}') { i++; return; }
      const startOff = i;
      const p = readPrelude();
      if (p.term === '{') {
        i++;
        if (p.text.startsWith('@') || inAt) {
          const sub = { selector: p.text, decls: [], comment: null, source };
          parseBlock(sub, true);
          for (const d of sub.decls) if (d.name.startsWith('--')) skippedAt.push({ ...d, atRule: p.text });
          continue;
        }
        const r = { selector: p.text, decls: [], comment, section, source, line: lineOf(startOff) };
        comment = null;
        rules.push(r);
        parseBlock(r, false);
        continue;
      }
      // declaration (; or } terminated)
      if (p.term === ';') i++;
      const colon = p.text.indexOf(':');
      if (rule && colon > 0) {
        const name = p.text.slice(0, colon).trim();
        const value = p.text.slice(colon + 1).trim().replace(/\s+/g, ' ');
        let trailing = null;
        let j = i;
        while (j < n && (text[j] === ' ' || text[j] === '\t')) j++;
        if (text.startsWith('/*', j)) { const save = i; i = j; trailing = readComment(); if (!rule) i = save; }
        rule.decls.push({ name, value, line: lineOf(startOff), trailing, preceding: comment, section: rule.section ?? section });
      }
    }
  }
  const root = { selector: '', decls: [] };
  parseBlock(root, false);
  return { rules, skippedAt };
}

// ======================================================================================================================
// 2. Selector analysis and cascade
// ======================================================================================================================
function analyzeSelector(sel, strict) {
  const attrs = {};
  let spec = 0, rootish = false;
  let rest = sel.replace(/\[([\w-]+)(?:=(?:'([^']*)'|"([^"]*)"|([^\]\s]+)))?\]/g, (_m, a, v1, v2, v3) => {
    attrs[a] = v1 ?? v2 ?? v3 ?? 'true'; spec++; return ' ';
  });
  rest = rest.replace(/:root|\.jk-chart/g, () => { rootish = true; spec++; return ' '; });
  rest = rest.replace(/\bhtml\b/g, () => { rootish = true; return ' '; });
  rest = rest.replace(/[\s>+~]/g, '');
  if (rest) return null;
  if (strict && !rootish) return null;
  return { attrs, spec };
}
const splitTop = (s, sep) => {
  const out = []; let depth = 0, q = null, cur = '';
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (q) { cur += c; if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (depth === 0 && (sep === ' ' ? /\s/.test(c) : c === sep)) { if (cur !== '' || sep !== ' ') out.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur !== '' || sep !== ' ') out.push(cur);
  return out.map((x) => x.trim());
};

// ======================================================================================================================
// 3. Colour maths
// ======================================================================================================================
const NAMED = { white: [1, 1, 1], black: [0, 0, 0] };
const clamp01 = (x) => Math.min(1, Math.max(0, x));
function hexToColor(h) {
  h = h.slice(1);
  if (![3, 4, 6, 8].includes(h.length) || /[^0-9a-f]/i.test(h)) return null;
  if (h.length <= 4) h = [...h].map((c) => c + c).join('');
  const v = (k) => parseInt(h.slice(k, k + 2), 16);
  return { r: v(0) / 255, g: v(2) / 255, b: v(4) / 255, a: h.length === 8 ? v(6) / 255 : 1 };
}
const num = (s, pctBase = 1) => (/%$/.test(s) ? (parseFloat(s) / 100) * pctBase : parseFloat(s));
function alphaOf(s) { if (s === undefined) return 1; const v = /%$/.test(s) ? parseFloat(s) / 100 : parseFloat(s); return Number.isNaN(v) ? NaN : clamp01(v); }
function oklchToSrgb(L, C, Hdeg) {
  const h = (Hdeg * Math.PI) / 180;
  const a = C * Math.cos(h), b = C * Math.sin(h);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return lin.map((x) => { x = clamp01(x); return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055; });
}
function hslToSrgb(h, s, l) {
  h = (((h % 360) + 360) % 360) / 360;
  const f = (n) => { const k = (n + h * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}
/** Parse a fully substituted CSS colour; returns {r,g,b,a} or null. */
function parseColor(s) {
  s = s.trim();
  const low = s.toLowerCase();
  if (low.startsWith('#')) return hexToColor(low);
  if (low === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (NAMED[low]) return { r: NAMED[low][0], g: NAMED[low][1], b: NAMED[low][2], a: 1 };
  let m;
  if ((m = /^rgba?\((.*)\)$/i.exec(s))) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    if (p.length < 3 || p.length > 4) return null;
    const ch = p.slice(0, 3).map((x) => (/%$/.test(x) ? parseFloat(x) / 100 : parseFloat(x) / 255));
    const a = alphaOf(p[3]);
    if ([...ch, a].some(Number.isNaN)) return null;
    return { r: clamp01(ch[0]), g: clamp01(ch[1]), b: clamp01(ch[2]), a };
  }
  if ((m = /^hsla?\((.*)\)$/i.exec(s))) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    if (p.length < 3) return null;
    const [r, g, b] = hslToSrgb(parseFloat(p[0]), parseFloat(p[1]) / 100, parseFloat(p[2]) / 100);
    const a = alphaOf(p[3]);
    if ([r, g, b, a].some(Number.isNaN)) return null;
    return { r, g, b, a };
  }
  if ((m = /^oklch\((.*)\)$/i.exec(s))) {
    const p = m[1].split(/[\s/]+/).filter(Boolean);
    if (p.length < 3) return null;
    const L = /%$/.test(p[0]) ? parseFloat(p[0]) / 100 : parseFloat(p[0]);
    const C = /%$/.test(p[1]) ? (parseFloat(p[1]) / 100) * 0.4 : parseFloat(p[1]);
    const H = p[2] === 'none' ? 0 : parseFloat(p[2]);
    const a = alphaOf(p[3]);
    if ([L, C, H, a].some(Number.isNaN)) return null;
    const [r, g, b] = oklchToSrgb(L, C, H);
    return { r, g, b, a };
  }
  if ((m = /^color-mix\((.*)\)$/is.exec(s))) {
    const args = splitTop(m[1], ',');
    if (args.length !== 3) return { error: 'color-mix with an unexpected argument count' };
    if (!/^in\s+srgb$/i.test(args[0])) return { error: `color-mix in "${args[0]}" is not supported (only "in srgb")` };
    const part = (x) => {
      let pc = null, col = x;
      let mm = /^(.*?)\s+(\d*\.?\d+)%$/s.exec(x);
      if (mm) { col = mm[1]; pc = parseFloat(mm[2]); }
      else if ((mm = /^(\d*\.?\d+)%\s+(.*)$/s.exec(x))) { pc = parseFloat(mm[1]); col = mm[2]; }
      return { c: parseColor(col), pc };
    };
    const A = part(args[1]), B = part(args[2]);
    if (!A.c || !B.c) return null;
    if (A.c.error) return A.c;
    if (B.c.error) return B.c;
    let p1 = A.pc, p2 = B.pc;
    if (p1 === null && p2 === null) { p1 = 50; p2 = 50; }
    else if (p1 === null) p1 = 100 - p2;
    else if (p2 === null) p2 = 100 - p1;
    const sum = p1 + p2;
    if (sum === 0) return null;
    const w1 = p1 / sum, w2 = p2 / sum;
    const alphaMult = Math.min(1, sum / 100);
    const a = (A.c.a * w1 + B.c.a * w2); // premultiplied interpolation
    const ch = (k) => (a === 0 ? 0 : (A.c[k] * A.c.a * w1 + B.c[k] * B.c.a * w2) / a);
    return { r: ch('r'), g: ch('g'), b: ch('b'), a: a * alphaMult };
  }
  if ((m = /^(\d*\.?\d+)\s+(\d*\.?\d+)\s+(\d*\.?\d+)$/.exec(s))) return { r: clamp01(+m[1] / 255), g: clamp01(+m[2] / 255), b: clamp01(+m[3] / 255), a: 1 };
  return null;
}
const outColor = (c) => ({ r: rnd(c.r), g: rnd(c.g), b: rnd(c.b), a: rnd(c.a) });
const h2 = (x) => Math.round(clamp01(x) * 255).toString(16).padStart(2, '0');
const hexOf = (c) => `#${h2(c.r)}${h2(c.g)}${h2(c.b)}${c.a < 1 ? h2(c.a) : ''}`.toUpperCase();
const lum = (c) => { const f = (x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };

// ======================================================================================================================
// 4. Value classification (after var() substitution)
// ======================================================================================================================
class Unresolvable extends Error {}
function evalCalc(str) {
  let prev;
  do {
    prev = str;
    str = str.replace(/calc\(((?:[^()]|\([^()]*\))*)\)/g, (_m, e) => {
      if (/^\s*[\d.]+px\s*\*\s*[\d.]+\s*$/.test(e)) e = e.replace('px', '');
      if (!/^[\d\s.+\-*/()]+$/.test(e)) throw new Unresolvable(`calc() with units or keywords: calc(${e})`);
      // eslint-disable-next-line no-new-func
      return String(rnd(Function(`"use strict";return (${e})`)()));
    });
  } while (str !== prev);
  return str;
}
const toPx = (tok) => {
  const m = /^(-?\d*\.?\d+)(px|rem)?$/.exec(tok);
  if (!m) return null;
  return m[2] === 'rem' ? parseFloat(m[1]) * 16 : parseFloat(m[1]);
};
function parseShadow(s) {
  const layers = [];
  for (const seg of splitTop(s, ',')) {
    const toks = splitTop(seg, ' ');
    let inset = false, color = null; const lens = [];
    for (const t of toks) {
      if (t.toLowerCase() === 'inset') inset = true;
      else if (toPx(t) !== null) lens.push(toPx(t));
      else { const c = parseColor(t); if (!c || c.error || color) return null; color = c; }
    }
    if (!color || lens.length < 2 || lens.length > 4) return null;
    layers.push({ type: inset ? 'INNER_SHADOW' : 'DROP_SHADOW', x: lens[0], y: lens[1], blur: lens[2] ?? 0, spread: lens[3] ?? 0, color: outColor(color) });
  }
  return layers.length ? layers : null;
}
/** s: substituted value. Returns {type, value, unit?} or {error}. */
function classify(css, s) {
  s = evalCalc(s).trim();
  if (/^--font-/.test(css) && !/^(auto|none|inherit|initial)$/.test(s)) return { type: 'STRING', value: s, unit: 'font' };
  if (s === 'auto' || s === 'none' || s === 'inherit' || s === 'initial') return { error: `CSS keyword "${s}": no value to publish${s === 'none' ? ' (inert default for a runtime-set property)' : ' (layout-driven)'}` };
  if (/url\(/i.test(s)) return { error: 'url() cursor image with a keyword fallback: an asset, not a Figma variable (use the SVG file)' };
  const c = parseColor(s);
  if (c && c.error) return { error: c.error };
  if (c) return { type: 'COLOR', value: outColor(c) };
  const sh = parseShadow(s);
  if (sh) return { type: 'EFFECT', value: sh };
  let m;
  if ((m = /^(-?\d*\.?\d+)(px|rem|ms|s|deg)?$/.exec(s))) {
    const v = parseFloat(m[1]);
    if (m[2] === 'rem') return { type: 'FLOAT', value: rnd(v * 16), unit: 'px' };
    if (m[2] === 's') return { type: 'FLOAT', value: rnd(v * 1000), unit: 'ms' };
    return { type: 'FLOAT', value: v, unit: m[2] ?? '' };
  }
  if (/^cubic-bezier\(/.test(s)) return { type: 'STRING', value: s, unit: 'easing' };
  return { error: `unsupported value "${s.length > 60 ? s.slice(0, 57) + '...' : s}"` };
}

// ======================================================================================================================
// 5. Load sources
// ======================================================================================================================
if (!fs.existsSync(TOKENS_CSS)) { console.error(`tokens.css not found at ${TOKENS_CSS}`); process.exit(1); }
const git = (...a) => { try { return execFileSync('git', ['-C', KIT, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
const commit = git('rev-parse', 'HEAD');
const dirty = git('status', '--porcelain', '--', 'src/tokens', 'src/styles', 'tailwind-preset.cjs');
const generatedFrom = commit ? commit + (dirty ? '+uncommitted-changes' : '') : 'unknown (not a git checkout)';

const sources = [];
const parsedTokens = parseCss(fs.readFileSync(TOKENS_CSS, 'utf8'), 'src/tokens/tokens.css');
sources.push({ file: 'src/tokens/tokens.css', strict: false, ...parsedTokens });
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.css') ? [path.join(dir, e.name)] : []));
}
const stylesDir = path.join(KIT, 'src/styles');
if (fs.existsSync(stylesDir)) {
  for (const f of walk(stylesDir).sort()) {
    const rel = path.relative(KIT, f);
    sources.push({ file: rel, strict: true, ...parseCss(fs.readFileSync(f, 'utf8'), rel) });
  }
}

// Collect token declarations in cascade order
const decls = []; // {name,value,attrs,spec,order,source,line,trailing,preceding,section,rule}
let order = 0;
let scopedSkipped = 0;
const scopedBySource = {};
for (const src of sources) {
  for (const rule of src.rules) {
    const hasCustom = rule.decls.some((d) => d.name.startsWith('--'));
    if (!hasCustom) continue;
    const sels = splitTop(rule.selector, ',').map((s) => analyzeSelector(s, src.strict));
    if (sels.some((x) => !x)) {
      const k = rule.decls.filter((d) => d.name.startsWith('--')).length;
      scopedSkipped += k; scopedBySource[src.file] = (scopedBySource[src.file] ?? 0) + k;
      if (!src.strict) throw new Error(`tokens.css rule "${rule.selector}" has a selector the exporter does not understand`);
      continue;
    }
    for (const d of rule.decls) {
      if (!d.name.startsWith('--')) continue;
      for (const sel of sels) decls.push({ ...d, ...sel, order: order++, source: src.file, rule, ruleSelector: rule.selector });
    }
  }
  scopedSkipped += src.skippedAt.length;
  if (src.skippedAt.length) scopedBySource[src.file] = (scopedBySource[src.file] ?? 0) + src.skippedAt.length;
}
const tokensCssAtRuleDecls = sources[0].skippedAt;

// Variant axes discovered from selectors
const variantAxes = new Map(); // key "attr=value" -> {attr,value}
for (const d of decls) for (const [a, v] of Object.entries(d.attrs)) if (a !== 'data-theme') variantAxes.set(`${a}=${v}`, { attr: a, value: v });
const THEMES = ['Light', 'Dark'];
const ctxList = []; // {key, theme, variant}
for (const th of THEMES) {
  ctxList.push({ key: `${th}|`, theme: th, variant: null });
  for (const [k, v] of variantAxes) ctxList.push({ key: `${th}|${k}`, theme: th, variant: v });
}
const effective = new Map(); // ctx.key -> Map(name -> decl)
for (const ctx of ctxList) {
  const attrs = { 'data-theme': ctx.theme.toLowerCase() };
  if (ctx.variant) attrs[ctx.variant.attr] = ctx.variant.value;
  const matching = decls.filter((d) => Object.entries(d.attrs).every(([a, v]) => attrs[a] === v));
  matching.sort((a, b) => a.spec - b.spec || a.order - b.order);
  const map = new Map();
  for (const d of matching) map.set(d.name, d);
  effective.set(ctx.key, map);
}

// Names in tokens.css (the contract)
const tokenNames = [];
const firstDecl = new Map();
for (const d of decls) if (!firstDecl.has(d.name)) { firstDecl.set(d.name, d); }
for (const [name, d] of firstDecl) if (d.source === 'src/tokens/tokens.css') tokenNames.push(name);
const allNames = [...firstDecl.keys()];

// ======================================================================================================================
// 6. Resolve values per context
// ======================================================================================================================
const notes = [];
const noteOnce = new Set();
const note = (key, text) => { if (!noteOnce.has(key)) { noteOnce.add(key); notes.push(text); } };
const fallbackUsed = new Map(); // css name -> var name

function substitute(str, ctxKey, stack, owner) {
  let out = '', i = 0;
  while (i < str.length) {
    const j = str.indexOf('var(', i);
    if (j < 0) { out += str.slice(i); break; }
    out += str.slice(i, j);
    let depth = 0, k = j + 3;
    for (; k < str.length; k++) { if (str[k] === '(') depth++; else if (str[k] === ')') { depth--; if (depth === 0) break; } }
    const inner = str.slice(j + 4, k);
    const parts = splitTop(inner, ',');
    const ref = parts[0].trim();
    const fb = parts.length > 1 ? inner.slice(inner.indexOf(',') + 1).trim() : null;
    const target = effective.get(ctxKey).get(ref);
    let val;
    if (target) {
      if (stack.includes(ref)) throw new Unresolvable(`circular reference ${[...stack, ref].join(' -> ')}`);
      val = substitute(target.value, ctxKey, [...stack, ref], owner);
    } else if (fb !== null) {
      fallbackUsed.set(owner, ref);
      val = substitute(fb, ctxKey, stack, owner);
    } else throw new Unresolvable(`var(${ref}) is not defined in any token source`);
    out += val;
    i = k + 1;
  }
  return out;
}
function resolveIn(name, ctx) {
  const d = effective.get(ctx.key).get(name);
  if (!d) return { missing: true };
  try { return { raw: d.value, ...classify(name, substitute(d.value, ctx.key, [name], name)) }; }
  catch (e) { if (e instanceof Unresolvable) return { raw: d.value, error: e.message }; throw e; }
}
const R = new Map(); // `${name}|${ctxKey}` -> result
for (const name of allNames) for (const ctx of ctxList) R.set(`${name}|${ctx.key}`, resolveIn(name, ctx));
const base = { Light: ctxList[0], Dark: ctxList.find((c) => c.theme === 'Dark' && !c.variant) };
const res = (name, theme) => R.get(`${name}|${base[theme].key}`);
const sameVal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ======================================================================================================================
// 7. Naming
// ======================================================================================================================
const BG = ['FRAME_FILL', 'SHAPE_FILL'], TXT = ['TEXT_FILL'], INK = ['TEXT_FILL', 'SHAPE_FILL'], LINE = ['STROKE_COLOR'];
const ANY = ['FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL', 'STROKE_COLOR'], SHAPE = ['SHAPE_FILL', 'STROKE_COLOR'];
const colorRules = [
  // Phase 3 (JK-66): state, attention, plan and heat for the executive cards.
  [/^state-(good|warn|crit|neutral)$/, (m) => [`state/${m[1]}`, ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR', 'TEXT_FILL']]],
  [/^state-(good|warn|crit|neutral)-soft$/, (m) => [`state/${m[1]}-soft`, ['FRAME_FILL', 'SHAPE_FILL']]],
  [/^state-(good|warn|crit|neutral)-ink$/, (m) => [`state/${m[1]}-ink`, ['TEXT_FILL', 'SHAPE_FILL']]],
  [/^attention-(watch|act)$/, (m) => [`attention/${m[1]}`, ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR']]],
  [/^viz-plan$/, () => ['viz/plan', ['SHAPE_FILL', 'STROKE_COLOR', 'FRAME_FILL']]],
  [/^heat-(\d)$/, (m) => [`heat/${m[1]}`, ['FRAME_FILL', 'SHAPE_FILL']]],
  [/^heat-ink-(\d)$/, (m) => [`heat/ink-${m[1]}`, ['TEXT_FILL']]],
  [/^ink(?:-(\d))?$/, (m) => [`text/ink${m[1] ? '-' + m[1] : ''}`, INK]],
  [/^inkp$/, () => ['text/inkp', INK]],
  [/^mute$/, () => ['text/mute', TXT]],
  [/^paper(?:-(2|3|hover))?$/, (m) => [`surface/paper${m[1] ? '-' + m[1] : ''}`, BG]],
  [/^(sidebar|nav-active|seg-active|canvas|track|chip)$/, (m) => [`surface/${m[1]}`, BG]],
  [/^panel2$/, () => ['surface/panel-2', BG]],
  [/^panel$/, () => ['surface/panel', BG]],
  [/^dot(-near)?$/, (m) => [`surface/dot${m[1] ?? ''}`, SHAPE]],
  [/^line$/, () => ['line/default', LINE]],
  [/^line-(2|strong)$/, (m) => [`line/${m[1]}`, LINE]],
  [/^pline$/, () => ['line/panel', LINE]],
  [/^accent$/, () => ['accent/default', ANY]],
  [/^accent-fg$/, () => ['accent/fg', INK]],
  [/^accent-soft$/, () => ['accent/soft', BG]],
  [/^acc$/, () => ['accent/acc', ANY]],
  [/^acc-ink$/, () => ['accent/acc-ink', INK]],
  [/^acc-soft$/, () => ['accent/acc-soft', BG]],
  [/^jody$/, () => ['brand/jody', ANY]],
  [/^jody-ink$/, () => ['brand/jody-ink', INK]],
  [/^jody-soft$/, () => ['brand/jody-soft', BG]],
  [/^focus$/, () => ['focus/ring', LINE]],
  [/^(gain|loss|buy|sell|trade|highlight|danger|ok)$/, (m) => [`state/${m[1]}`, ANY]],
  [/^(gain|loss|ok)-soft$/, (m) => [`state/${m[1]}-soft`, BG]],
  [/^(gain|loss)-(strong|muted|2)$/, (m) => [`state/${m[1]}-${m[2]}`, ANY]],
  [/^warn-bg$/, () => ['state/warn-bg', BG]],
  [/^warn-fg$/, () => ['state/warn-fg', TXT]],
  [/^warn-icon$/, () => ['state/warn-icon', SHAPE]],
  [/^chart-(bar|bar-2|\d|gain|loss)$/, (m) => [`viz/chart-${m[1]}`, SHAPE]],
  [/^chart-grid$/, () => ['viz/chart-grid', LINE]],
  [/^chart-axis$/, () => ['viz/chart-axis', ['STROKE_COLOR', 'TEXT_FILL']]],
  [/^series-(line|bar)-(\d)$/, (m) => [`viz/series-${m[1]}-${m[2]}`, SHAPE]],
  [/^viz-(\d|muted|grid)$/, (m) => [`viz/${m[1]}`, SHAPE]],
  [/^tone-(.+)$/, (m) => [`tone/${m[1]}`, ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR']]],
  [/^jody-rainbow-(\d)$/, (m) => [`cursor/rainbow-${m[1]}`, SHAPE]],
  [/^jody-arrow-([ab])$/, (m) => [`cursor/arrow-${m[1]}`, SHAPE]],
  [/^grip$/, () => ['section/grip', SHAPE]],
  [/^jd-(grey|blue)$/, (m) => [`handle/${m[1]}`, SHAPE]],
  [/^look-(.+)$/, (m) => [`look/${m[1]}`, SHAPE]],
  [/^quad-(.+)$/, (m) => [`quadrant/${m[1]}`, SHAPE]],
  [/^zone-(.+)$/, (m) => [`zone/${m[1]}`, SHAPE]],
  [/^jk-(.+)$/, (m) => [`component/${m[1]}`, ANY]],
];
const floatRules = [
  [/^figure-size$/, () => ['Size', 'figure/size', ['FONT_SIZE']]],
  [/^figure-size-sm$/, () => ['Size', 'figure/size-sm', ['FONT_SIZE']]],
  [/^radius$/, () => ['Size', 'radius/base', ['CORNER_RADIUS']]],
  [/^radius-(.+)$/, (m) => ['Size', `radius/${m[1]}`, ['CORNER_RADIUS']]],
  [/^rad-(.+)$/, (m) => ['Size', `radius/${m[1]}`, ['CORNER_RADIUS']]],
  [/^card-pad$/, () => ['Size', 'spacing/card-pad', ['GAP', 'WIDTH_HEIGHT']]],
  [/^fade-h$/, () => ['Size', 'card/fade-height', ['WIDTH_HEIGHT']]],
  [/^in-outline$/, () => ['Size', 'card/in-outline', ['STROKE_FLOAT']]],
  [/^in-scale$/, () => ['Size', 'card/in-scale', []]],
  [/^in-tilt$/, () => ['Size', 'card/in-tilt-deg', []]],
  [/^hint-k$/, () => ['Size', 'card/hint-scale', []]],
  [/^card-in-op$/, () => ['Size', 'card/in-opacity', ['OPACITY']]],
  [/^sh-y$/, () => ['Effect', 'shadow/offset-y', ['EFFECT_FLOAT']]],
  [/^sh-blur$/, () => ['Effect', 'shadow/blur', ['EFFECT_FLOAT']]],
  [/^sh-a$/, () => ['Effect', 'shadow/alpha', []]],
  [/^sh-k$/, () => ['Effect', 'shadow/strength', []]],
  [/^ts-(.+)$/, (m) => ['Type', `type-scale/${m[1]}`, []]],
  [/^figure-weight$/, () => ['Type', 'font/figure-weight', ['FONT_WEIGHT']]],
  [/^dur$/, () => ['Motion', 'motion/duration/base', []]],
  [/^dur-(.+)$/, (m) => ['Motion', `motion/duration/${m[1]}`, []]],
];
const effectNames = { 'shadow-card': 'shadow/card', 'shadow-pop': 'shadow/pop', sh: 'shadow/panel', 'card-out': 'shadow/card-out', 'chrome-out': 'shadow/chrome', 'card-in': 'shadow/card-in' };

// ======================================================================================================================
// 8. Build variables, effect styles, unresolved
// ======================================================================================================================
const collections = new Map();
const COLL_DEF = [
  ['Color', ['Light', 'Dark']], ['Size', ['Default']], ['Layer', ['Default']], ['Type', ['Default']], ['Motion', ['Default']],
  ['Effect', ['Light', 'Dark']], ['Themed', ['Light', 'Dark']],
];
for (const [n, modes] of COLL_DEF) collections.set(n, { name: n, modes, variables: [] });
const usedNames = new Set();
const uniq = (collection, name, css) => {
  const key = `${collection}:${name}`;
  if (!usedNames.has(key)) { usedNames.add(key); return name; }
  note(`dup-${key}`, `Figma name collision "${name}" in ${collection}: ${css} renamed to ${name}--${css.slice(2)}`);
  const alt = `${name}--${css.slice(2)}`; usedNames.add(`${collection}:${alt}`); return alt;
};
const effectStyles = [];
const unresolved = [];
const placed = new Set();
let layerGroup = 'app';

const aliasOfRaw = (raw) => { const m = /^var\((--[\w-]+)\)$/.exec(raw ?? ''); return m ? m[1] : null; };
function describe(d, extra) {
  const bits = [];
  const c = d.trailing ?? d.preceding ?? d.rule?.comment ?? null;
  if (c) bits.push(c.replace(/\s+/g, ' ').trim().slice(0, 240));
  if (extra) bits.push(extra);
  return bits.join(' ');
}

for (const name of allNames) {
  const first = firstDecl.get(name);
  const L = res(name, 'Light'), D = res(name, 'Dark');
  const lastLight = effective.get(base.Light.key).get(name);
  const isTok = first.source === 'src/tokens/tokens.css';
  const srcTag = first.source;
  const pushUnresolved = (reason) => unresolved.push({ css: name, reason, value: lastLight?.value ?? first.value, source: srcTag, line: first.line });
  if (L.error || D.error) { pushUnresolved(L.error ?? D.error); placed.add(name); continue; }
  if (L.missing && D.missing) { pushUnresolved('declared only inside a variant selector; no base value'); continue; }
  const lv = L.missing ? D : L, dv = D.missing ? L : D;
  if (lv.type !== dv.type) { pushUnresolved(`type differs between Light (${lv.type}) and Dark (${dv.type})`); continue; }
  const alias = aliasOfRaw(lastLight?.value);
  const desc = describe(lastLight ?? first, alias ? `Alias of ${alias}.` : null);
  const fb = fallbackUsed.get(name);
  const fbNote = fb ? `Uses the fallback because ${fb} is not defined in the kit (the handles engine sets it at runtime).` : null;
  const description = [desc, fbNote].filter(Boolean).join(' ');

  if (lv.type === 'EFFECT') {
    const nm = name.slice(2);
    const sname = effectNames[nm] ?? `shadow/${nm}`;
    effectStyles.push({
      name: sname, css: name, source: srcTag,
      layers: lv.value,
      modes: { Light: lv.value, Dark: dv.value },
      themeDependent: !sameVal(lv.value, dv.value),
      description,
    });
    continue;
  }
  let coll, vname, scopes, type = lv.type, values, extra = {};
  if (/^--z-/.test(name)) {
    if (lv.type !== 'FLOAT') { pushUnresolved('z-index is not a number'); continue; }
    const pc = (first.preceding ?? first.rule?.comment ?? '');
    if (/^layers:/i.test(pc)) layerGroup = /app chrome/i.test(pc) ? 'app' : /board world/i.test(pc) ? 'board' : pc.replace(/^layers:\s*/i, '').split(/[\s(]/)[0];
    coll = 'Layer'; vname = `layer/${layerGroup}/${name.slice(4)}`; scopes = [];
  } else if (lv.type === 'COLOR') {
    let hit = null;
    for (const [re, fn] of colorRules) { const m = re.exec(name.slice(2)); if (m) { hit = fn(m); break; } }
    if (!hit) { hit = [`misc/${name.slice(2)}`, SHAPE]; note(`misc-${name}`, `No naming rule for colour ${name}; exported as ${hit[0]}. Add a rule in export-tokens.mjs.`); }
    coll = 'Color'; [vname, scopes] = hit;
  } else {
    let hit = null;
    if (lv.type === 'STRING' && /^--font-/.test(name)) {
      const k = name.slice(7);
      hit = ['Type', k === 'features' ? 'font/features' : `font/${k}`, k === 'features' ? [] : ['FONT_FAMILY']];
    } else if (lv.type === 'STRING' && /^--ease-/.test(name)) hit = ['Motion', `motion/easing/${name.slice(7)}`, []];
    else if (lv.type === 'FLOAT') for (const [re, fn] of floatRules) { const m = re.exec(name.slice(2)); if (m) { hit = fn(m); break; } }
    if (!hit) { hit = ['Themed', `misc/${name.slice(2)}`, []]; note(`misc-${name}`, `No naming rule for ${lv.type} ${name}; exported as ${hit[1]} in "Themed". Add a rule in export-tokens.mjs.`); }
    [coll, vname, scopes] = hit;
    const differs = !sameVal(lv.value, dv.value);
    if (coll === 'Size' && differs) { coll = 'Themed'; note(`themed-${name}`, `${name} differs between Light and Dark, so it is in the "Themed" collection (Light/Dark modes) and not in Size.`); }
    if (lv.type === 'STRING' && /^font\//.test(vname) && vname !== 'font/features') {
      extra.cssValue = lv.value;
      const first1 = splitTop(lv.value, ',')[0].replace(/^['"]|['"]$/g, '').trim();
      const first2 = splitTop(dv.value, ',')[0].replace(/^['"]|['"]$/g, '').trim();
      extra.fontPair = { Light: first1, Dark: first2 };
    }
  }
  const modes = collections.get(coll).modes;
  if (extra.fontPair) { values = modes.length === 2 ? extra.fontPair : { Default: extra.fontPair.Light }; delete extra.fontPair; }
  if (!values) values = modes.length === 2 ? { Light: lv.value, Dark: dv.value } : { Default: lv.value };
  if (modes.length === 1 && !sameVal(lv.value, dv.value)) note(`darkdiff-${name}`, `${name} differs in Dark but sits in a one-mode collection; Dark value dropped. Fix the routing in export-tokens.mjs.`);
  const v = { name: uniq(coll, vname, name), css: name, type, scopes, values, description };
  if (alias) v.aliasOf = alias;
  if (!isTok) v.source = srcTag;
  Object.assign(v, extra);
  if (lv.unit && !['easing','px','font'].includes(lv.unit)) v.unit = lv.unit;
  collections.get(coll).variables.push(v);
}

// ======================================================================================================================
// 9. Tailwind preset (require), type scale
// ======================================================================================================================
const presetPath = path.join(KIT, 'tailwind-preset.cjs');
let preset = null, createPresetOk = false;
try {
  const req = createRequire(presetPath);
  preset = req(presetPath);
  createPresetOk = typeof preset.createPreset === 'function';
} catch (e) { notes.push(`tailwind-preset.cjs could not be require()d (${e.message.split('\n')[0]}); fonts, 2xs and cross-checks skipped.`); }

const WEIGHTS = { 100: 'Thin', 200: 'Extra Light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semi Bold', 700: 'Bold', 800: 'Extra Bold', 900: 'Black' };
const textStyles = [];
const cssFontPrimary = (token) => {
  const r = res(token, 'Light');
  return r && r.type === 'COLOR' ? null : (collections.get('Type').variables.find((v) => v.css === token)?.values.Light ?? null);
};
let sansFamily = cssFontPrimary('--font-sans');
let ext = {};
if (preset) {
  ext = preset.theme?.extend ?? {};
  // font families the preset adds beyond tokens.css (hand, logo)
  const prim = (stack) => String(stack[0]).replace(/^['"]|['"]$/g, '');
  for (const [k, stack] of Object.entries(ext.fontFamily ?? {})) {
    const first = String(stack[0]);
    if (/^var\(/.test(first)) continue; // mono, num, serif: tokens.css owns them
    const family = prim(stack);
    if (k === 'sans') {
      sansFamily ??= family;
      if (sansFamily !== family) note('sans-mismatch', `Primary sans family differs: tokens.css --font-sans is "${sansFamily}", preset fontFamily.sans is "${family}".`);
      continue;
    }
    collections.get('Type').variables.push({
      name: uniq('Type', `font/${k}`, `preset.${k}`), css: null, source: 'tailwind-preset.cjs (theme.extend.fontFamily)', type: 'STRING', scopes: ['FONT_FAMILY'],
      values: { Default: family }, cssValue: stack.join(', '), description: `Tailwind font-${k} family (no CSS custom property).`,
    });
  }
  // cross-check: every var(--x) the preset uses is defined
  const refs = new Set();
  const scan = (o) => {
    if (typeof o === 'function') { try { scan(o({ opacityValue: undefined })); } catch { /* ignore */ } return; }
    if (typeof o === 'string') { for (const m of o.matchAll(/var\((--[\w-]+)/g)) refs.add(m[1]); return; }
    if (o && typeof o === 'object') Object.values(o).forEach(scan);
  };
  for (const key of ['fontFamily', 'fontWeight', 'borderRadius', 'colors', 'boxShadow', 'zIndex', 'transitionDuration', 'transitionTimingFunction']) scan(ext[key]);
  const missing = [...refs].filter((r) => !firstDecl.has(r) && !/^--(kb-inset)$/.test(r));
  if (missing.length) note('preset-missing', `tailwind-preset.cjs references custom properties that no token source defines: ${missing.join(', ')}.`);
  const used = new Set(refs);
  const colorsUnused = tokenNames.filter((n) => !used.has(n));
  void colorsUnused;
  // radii / shadows in the preset are var() aliases of tokens.css, so they add no new variables; verify they point at exported tokens
  const radiusNames = Object.fromEntries(Object.entries(ext.borderRadius ?? {}).map(([k, v]) => [k, v]));
  void radiusNames;
}

// type scale (typeScale.ts) + preset fontSize
const scaleFile = path.join(KIT, 'src/tokens/typeScale.ts');
const lineFromPreset = {};
for (const [k, v] of Object.entries(ext.fontSize ?? {})) {
  const px = String(Array.isArray(v) ? v[0] : v).endsWith('rem') ? parseFloat(Array.isArray(v) ? v[0] : v) * 16 : parseFloat(Array.isArray(v) ? v[0] : v);
  const lh = Array.isArray(v) && v[1] ? (String(v[1]).endsWith('rem') ? parseFloat(v[1]) * 16 : parseFloat(v[1])) : null;
  if (lh) lineFromPreset[px] = { lh, key: k };
}
const fam = sansFamily ?? 'Inter';
if (fs.existsSync(scaleFile)) {
  const src = fs.readFileSync(scaleFile, 'utf8');
  const block = /export const TYPE_SCALE = \{([\s\S]*?)\n\} as const/.exec(src);
  if (!block) notes.push('typeScale.ts: TYPE_SCALE block not found; type scale skipped.');
  else {
    const kebab = (s) => s.replace(/([a-z])([A-Z0-9])/g, '$1-$2').replace(/([a-zA-Z])(\d)/g, '$1-$2').toLowerCase();
    for (const m of block[1].matchAll(/(\w+):\s*\{\s*size:\s*([\d.]+),\s*role:\s*'(\w+)'\s*\}/g)) {
      const size = parseFloat(m[2]);
      const pre = lineFromPreset[size];
      textStyles.push({
        name: `${m[3]}/${kebab(m[1])}`, fontFamily: fam, fontStyle: WEIGHTS[400], fontSize: size,
        lineHeight: pre ? pre.lh : Math.round(size * 1.4), lineHeightDerived: !pre, letterSpacing: 0,
        role: m[3], ...(pre ? { tailwind: `text-${pre.key}` } : {}),
      });
    }
  }
} else notes.push('src/tokens/typeScale.ts not found; no type scale.');
// preset sizes that have no typeScale entry
for (const [px, { lh, key }] of Object.entries(lineFromPreset)) {
  if (!textStyles.some((t) => t.fontSize === +px)) textStyles.push({ name: `tailwind/${key}`, fontFamily: fam, fontStyle: WEIGHTS[400], fontSize: +px, lineHeight: lh, lineHeightDerived: false, letterSpacing: 0, tailwind: `text-${key}` });
}
// weight style from the preset's fontWeight.figure token (--figure-weight)
{
  const w = res('--figure-weight', 'Light');
  const fw = w && w.type === 'FLOAT' ? w.value : null;
  if (fw && ext.fontWeight?.figure) {
    const body = textStyles.find((t) => t.fontSize === 14) ?? textStyles[0];
    if (body) textStyles.push({ name: 'figure/body-md', fontFamily: fam, fontStyle: WEIGHTS[fw] ?? 'Regular', fontSize: body.fontSize, lineHeight: body.lineHeight, lineHeightDerived: true, letterSpacing: 0, tailwind: 'font-figure', description: `Numbers: --font-num at --figure-weight (${fw}).` });
  }
}
{
  const dup = new Set(); for (const t of textStyles) { if (dup.has(t.name)) note(`ts-dup-${t.name}`, `Duplicate text style name ${t.name}`); dup.add(t.name); }
}

// ======================================================================================================================
// 10. Variants (accent, canvas, deuteranopia ...): diff effective values against the base, per theme
// ======================================================================================================================
const varByCss = new Map();
for (const c of collections.values()) for (const v of c.variables) if (v.css) varByCss.set(v.css, { kind: 'variable', name: v.name, collection: c.name });
for (const e of effectStyles) varByCss.set(e.css, { kind: 'effectStyle', name: e.name });
const variants = [];
for (const [k, v] of variantAxes) {
  const changes = [];
  const sels = [...new Set(decls.filter((d) => d.attrs[v.attr] === v.value).map((d) => d.ruleSelector))];
  const comment = decls.find((d) => d.attrs[v.attr] === v.value && (d.rule?.comment))?.rule.comment ?? null;
  for (const th of THEMES) {
    for (const name of allNames) {
      const a = R.get(`${name}|${th}|`), b = R.get(`${name}|${th}|${k}`);
      if (!a || !b || a.missing || b.missing || a.error || b.error) continue;
      if (sameVal(a.value, b.value) && a.type === b.type) continue;
      const target = varByCss.get(name);
      if (!target) continue;
      changes.push({ mode: th, [target.kind === 'variable' ? 'variable' : 'effectStyle']: target.name, css: name, from: a.value, to: b.value });
    }
  }
  variants.push({
    name: `${v.attr.replace(/^data-/, '')}=${v.value}`, attribute: v.attr, value: v.value, selectors: sels,
    description: (comment ?? '').slice(0, 300), changes,
  });
}

// ======================================================================================================================
// 11. Consistency notes
// ======================================================================================================================
// redefinitions with equal specificity (a later rule silently wins)
{
  const bySig = new Map();
  for (const d of decls) {
    if (d.source !== 'src/tokens/tokens.css') continue;
    const key = `${d.name}|${JSON.stringify(d.attrs)}|${d.spec}`;
    if (!bySig.has(key)) bySig.set(key, []);
    bySig.get(key).push(d);
  }
  const redef = new Map();
  for (const list of bySig.values()) if (list.length > 1 && new Set(list.map((d) => d.value)).size > 1) {
    const dk = Object.keys(list[0].attrs).length ? 'Dark' : 'Light';
    if (!redef.has(list[0].name)) redef.set(list[0].name, []);
    redef.get(list[0].name).push(`${dk}: "${list[0].value}" (line ${list[0].line}) overridden by "${list[list.length - 1].value}" (line ${list[list.length - 1].line})`);
  }
  for (const [n, l] of redef) note(`redef-${n}`, `${n} is declared twice with different values (last wins): ${l.join('; ')}.`);
}
// fallback var
for (const [n, ref] of fallbackUsed) if (firstDecl.get(n)?.source === 'src/tokens/tokens.css') note(`fb-${n}`, `${n} falls back to a literal because ${ref.replace(/-[ld]$/, '-l / -d')} is never declared in the kit (the handles engine writes --jd-*-l / -d at runtime).`);
// colours with no Dark override and an extreme lightness
{
  const darkDeclared = new Set(decls.filter((d) => d.attrs['data-theme'] === 'dark').map((d) => d.name));
  const risky = [];
  for (const c of collections.get('Color').variables) {
    if (!c.css || c.source) continue;
    if (darkDeclared.has(c.css) || c.aliasOf) continue;
    const col = c.values.Light; if (col.a < 0.5) continue;
    const Lm = lum(col);
    if (Lm < 0.02 || Lm > 0.85) risky.push(`${c.css} ${hexOf(col)}`);
  }
  if (risky.length) note('dark-risky', `Colours with no dark override and a very dark or very light value (check them on the dark canvas${res('--canvas', 'Dark')?.value ? ' ' + hexOf(res('--canvas', 'Dark').value) : ''}): ${risky.join(', ')}.`);
  const noDark = collections.get('Color').variables.filter((c) => c.css && !c.source && !darkDeclared.has(c.css) && !c.aliasOf).length;
  notes.push(`${noDark} colour tokens have no dark override and take their Light value in Dark (aliases excluded).`);
}
// accent systems
if (firstDecl.has('--accent') && firstDecl.has('--acc') && firstDecl.has('--jody')) {
  const a = res('--accent', 'Light'), b = res('--acc', 'Light');
  if (a?.type === 'COLOR' && b?.type === 'COLOR' && !sameVal(a.value, b.value)) note('accents', `Three accent systems coexist: --accent (${hexOf(a.value)}, neutral ink), --acc / --jody (${hexOf(b.value)}, brand blue; hex vs RGB-channel forms). --focus follows --jody.`);
}
// duplicate z-index values
{
  const byVal = new Map();
  for (const v of collections.get('Layer').variables) { const k = v.values.Default; if (!byVal.has(k)) byVal.set(k, []); byVal.get(k).push(v.css); }
  for (const [k, l] of byVal) if (l.length > 1) note(`z-${k}`, `Same z-index ${k} on ${l.join(', ')} (intentional ties or copy errors?).`);
}
if (tokensCssAtRuleDecls.length) note('atrule', `tokens.css has ${tokensCssAtRuleDecls.length} custom properties inside at-rules (@media ...); they are NOT exported: ${tokensCssAtRuleDecls.map((d) => d.name).join(', ')}.`);
if (!variants.some((v) => /deuter|cvd|colou?r-?blind/i.test(v.name))) note('no-cvd', 'No deuteranopia / colour-blind mode exists in tokens.css (the only mention is a comment in src/styles/charts.css about CVD-checked --viz-2..6, which are plain light/dark tokens).');
if (scopedSkipped) note('scoped', `${scopedSkipped} component-scoped custom properties in src/styles are not exported (declared inside .jk-* rules, not on :root): ${Object.entries(scopedBySource).map(([f, c]) => `${path.basename(f)} ${c}`).join(', ')}.`);
// preset boxShadow keys point at known tokens
if (preset) for (const [k, v] of Object.entries(ext.boxShadow ?? {})) { const m = /^var\((--[\w-]+)\)$/.exec(v); if (m && !varByCss.has(m[1])) note(`shadow-${k}`, `Tailwind shadow-${k} points at ${m[1]}, which is not an effect style.`); }

// ======================================================================================================================
// 12. Write tokens.json
// ======================================================================================================================
const outCollections = [...collections.values()].filter((c) => c.variables.length || ['Color', 'Size', 'Layer'].includes(c.name));
const json = {
  generatedFrom,
  kitPath: KIT,
  collections: outCollections,
  textStyles,
  effectStyles,
  variants,
  unresolved,
  fontWeightStyles: WEIGHTS,
  notes,
};
fs.writeFileSync(OUT_JSON, JSON.stringify(json, null, 2) + '\n');

// ======================================================================================================================
// 13. Write tokens.md
// ======================================================================================================================
const esc = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const fmt = (t, v) => (v === undefined ? '' : t === 'COLOR' ? '`' + hexOf(v) + '`' : '`' + String(v) + '`');
let md = `# jody-kit tokens (generated)\n\nGenerated from kit commit \`${generatedFrom}\` by export-tokens.mjs. Do not edit; re-run the script.\n\n`;
md += `Colours are hex with alpha (\`#RRGGBBAA\` when alpha is below 1). Dark equals Light where tokens.css has no dark override.\n\n`;
for (const c of outCollections) {
  md += `## ${c.name} (${c.variables.length} variables; modes: ${c.modes.join(', ')})\n\n`;
  if (!c.variables.length) { md += '_empty_\n\n'; continue; }
  const two = c.modes.length === 2;
  md += `| Variable | CSS | Type | Scopes | ${two ? 'Light | Dark' : 'Value'} |\n|---|---|---|---|${two ? '---|---|' : '---|'}\n`;
  for (const v of c.variables) {
    const vals = two ? `${fmt(v.type, v.values.Light)} | ${fmt(v.type, v.values.Dark)}` : fmt(v.type, v.values.Default);
    md += `| ${esc(v.name)} | ${v.css ? '`' + v.css + '`' : '(preset)'} | ${v.type}${v.unit ? ' ' + v.unit : ''} | ${esc(v.scopes.join(', ') || '(none)')} | ${vals} |\n`;
  }
  md += '\n';
}
md += `## Effect styles (${effectStyles.length})\n\n| Style | CSS | Light | Dark |\n|---|---|---|---|\n`;
const layerStr = (ls) => ls.map((l) => `${l.type === 'INNER_SHADOW' ? 'inner ' : ''}${l.x} ${l.y} ${l.blur} ${l.spread} ${hexOf(l.color)}`).join('<br>');
for (const e of effectStyles) md += `| ${e.name} | \`${e.css}\` | ${layerStr(e.modes.Light)} | ${e.themeDependent ? layerStr(e.modes.Dark) : '(same)'} |\n`;
md += `\n## Text styles (${textStyles.length})\n\n| Style | Font | Style | Size | Line height | Letter spacing |\n|---|---|---|---|---|---|\n`;
for (const t of textStyles) md += `| ${t.name} | ${t.fontFamily} | ${t.fontStyle} | ${t.fontSize} | ${t.lineHeight}${t.lineHeightDerived ? ' (derived 1.4x)' : ''} | ${t.letterSpacing} |\n`;
md += `\n## Variants (documentation only, no extra modes)\n\n`;
for (const v of variants) {
  md += `### ${v.name}\n\nSelectors: ${v.selectors.map((s) => '`' + s.replace(/\s+/g, ' ') + '`').join(', ')}\n\n`;
  md += `| Mode | Token | CSS | From | To |\n|---|---|---|---|---|\n`;
  for (const ch of v.changes) {
    const isC = ch.from && typeof ch.from === 'object' && 'r' in ch.from;
    const f = (x) => (isC ? '`' + hexOf(x) + '`' : Array.isArray(x) ? layerStr(x) : '`' + x + '`');
    md += `| ${ch.mode} | ${esc(ch.variable ?? ch.effectStyle)} | \`${ch.css}\` | ${f(ch.from)} | ${f(ch.to)} |\n`;
  }
  md += '\n';
}
if (!variants.length) md += '_none_\n\n';
md += `## Unresolved (${unresolved.length})\n\n| CSS | Value | Reason |\n|---|---|---|\n`;
for (const u of unresolved) md += `| \`${u.css}\` | \`${esc(String(u.value).slice(0, 60))}\` | ${esc(u.reason)} |\n`;
md += `\n## Notes (${notes.length})\n\n${notes.map((n) => `- ${n}`).join('\n')}\n`;
fs.writeFileSync(OUT_MD, md);

// ======================================================================================================================
// 14. Summary
// ======================================================================================================================
const byType = {};
let cssVars = 0;
console.log(`kit: ${KIT}\ncommit: ${generatedFrom}`);
for (const c of outCollections) {
  const t = {}; for (const v of c.variables) { t[v.type] = (t[v.type] ?? 0) + 1; byType[v.type] = (byType[v.type] ?? 0) + 1; if (v.css && !v.source) cssVars++; }
  console.log(`  ${c.name.padEnd(8)} ${String(c.variables.length).padStart(4)} variables  [${c.modes.join('/')}]  ${JSON.stringify(t)}`);
}
console.log(`effect styles: ${effectStyles.length} (${effectStyles.filter((e) => e.themeDependent).length} differ in Dark)   text styles: ${textStyles.length}   variants: ${variants.map((v) => `${v.name} (${v.changes.length} changes)`).join(', ') || 'none'}`);
console.log(`by type: ${JSON.stringify(byType)}`);
const fromTokens = unresolved.filter((u) => u.source === 'src/tokens/tokens.css').length;
console.log(`tokens.css: ${tokenNames.length} custom properties = ${cssVars} variables + ${effectStyles.filter((e) => e.source === 'src/tokens/tokens.css').length} effect styles + ${fromTokens} unresolved`);
console.log(`unresolved (${unresolved.length}):`); for (const u of unresolved) console.log(`  ${u.css} [${path.basename(u.source)}]: ${u.reason}`);
console.log(`notes (${notes.length}):`); for (const n of notes) console.log(`  - ${n}`);
console.log(`wrote ${OUT_JSON}\nwrote ${OUT_MD}`);
