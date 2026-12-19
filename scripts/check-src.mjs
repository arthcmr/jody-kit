// Source rules oxlint cannot express (docs/BUILD_GUIDE.md "Hard rules", docs/03 section 4). Exit 1 on any hit.
//   1. Banned APIs through member access or other forms (window.localStorage, history.pushState, eval, new Function ...).
//   2. Hex or numeric rgb()/hsl() color literals outside src/tokens and src/styles (and the brand-color file COLOR_FILES).
//      A bare localStorage/sessionStorage identifier is banned too, except inside browserStorage() in src/internal/storage.ts.
//   3. The string "alvo-kit" anywhere in src.
//   4. Imports from stories/, playground/, fixtures/, src/devtools (except from devtools), or jody-kit self-imports.
//   5. Layering: each module may import only the modules listed in LAYERS below.
//   6. board/core and board/boot import no React.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const srcDir = join(root, 'src');

// Layering (docs/03 section 4). Key: module folder under src; value: modules it may import (itself always allowed).
// Same-level peers listed explicitly. EXTEND when a module is added.
const BASE = ['tokens', 'internal', 'icons'];
const CONTROLS = ['forms', 'filters', 'overlays', 'feedback', 'shortcuts'];
const DATA = ['charts', 'table', 'chat'];
const BOARD = ['board/core', 'board/react', 'board/handles', 'board/boot', 'board/compat'];
const CONTENT = ['items', 'widgets', 'agent', 'media/model'];
export const LAYERS = {
  tokens: [],
  internal: ['tokens'],
  icons: ['tokens', 'internal'],
  primitives: [...BASE],
  forms: [...BASE, 'primitives', ...CONTROLS],
  filters: [...BASE, 'primitives', ...CONTROLS],
  overlays: [...BASE, 'primitives', ...CONTROLS],
  feedback: [...BASE, 'primitives', ...CONTROLS],
  shortcuts: [...BASE, 'primitives', ...CONTROLS],
  charts: [...BASE, 'primitives', ...CONTROLS, ...DATA],
  table: [...BASE, 'primitives', ...CONTROLS, ...DATA],
  chat: [...BASE, 'primitives', ...CONTROLS, ...DATA],
  'board/core': [],
  'board/compat': ['board/core'],
  'board/boot': ['board/core', 'tokens'],
  'board/react': [...BASE, 'primitives', 'board/core'],
  'board/handles': [...BASE, 'primitives', 'board/core', 'board/react'],
  items: [...BASE, 'primitives', ...CONTROLS, ...DATA, ...BOARD, ...CONTENT],
  widgets: [...BASE, 'primitives', ...CONTROLS, ...DATA, ...BOARD, ...CONTENT],
  agent: [...BASE, 'primitives', ...CONTROLS, ...DATA, ...BOARD, ...CONTENT],
  'media/model': [...BASE, 'primitives', ...CONTROLS],
  navigation: [...BASE, 'primitives', ...CONTROLS, ...DATA, ...BOARD, ...CONTENT],
  surfaces: [...BASE, 'primitives', ...CONTROLS, ...DATA, ...BOARD, ...CONTENT, 'navigation'],
  // the full board: above board/react; it composes handles, chrome, items, widgets, overlays and navigation
  'board/full': [...BASE, 'primitives', ...CONTROLS, ...DATA, ...BOARD, ...CONTENT, 'navigation'],
  // jody-kit/exec (JK-69): the entry of the executive cards, whose code lives in widgets/exec. It only re-exports them
  exec: ['widgets'],
  devtools: null, // may import anything
  styles: [],
};
const NO_REACT = ['board/core', 'board/boot'];

const BANNED = [
  [/\b(?:window|globalThis|self)\s*\.\s*(?:localStorage|sessionStorage|fetch|indexedDB|XMLHttpRequest|WebSocket|EventSource|BroadcastChannel)\b/, 'banned global through member access'],
  [/\bhistory\s*\.\s*(?:pushState|replaceState)\b/, 'history navigation (no router in the kit)'],
  [/\bnavigator\s*\.\s*sendBeacon\b/, 'network (sendBeacon)'],
  [/\bchrome\s*\.\s*[a-z]/, 'chrome.* extension API'],
  [/(?<![\w.])eval\s*\(/, 'eval'],
  [/\bnew\s+Function\s*\(/, 'new Function'],
  [/\.innerHTML\s*=(?!=)/, 'innerHTML assignment'],
  [/\bdangerouslySetInnerHTML\b/, 'dangerouslySetInnerHTML'],
];
// Files allowed to hold color literals: third-party brand colors fixed by their owners (must not follow the theme).
const COLOR_FILES = new Set(['src/icons/brandColors.ts']);
// The one sanctioned bare localStorage use: the guarded adapter. Matched by file and function name.
const STORAGE_FILE = 'src/internal/storage.ts';
const STORAGE_FN = /^export function browserStorage\b/;
const BARE_STORAGE = /\b(?:localStorage|sessionStorage)\b/;
const COLOR = [
  [/(?<![\w&/-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/, 'hex color literal (use tokens)'],
  [/\b(?:rgba?|hsla?)\(\s*[\d.]/, 'numeric color literal (use tokens)'],
];

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** Module key for a file under src: "board/core", "media/model", "primitives" ... */
function moduleOf(file) {
  const rel = relative(srcDir, file).split(sep);
  if (rel[0] === 'board' || rel[0] === 'media') return `${rel[0]}/${rel[1]}`;
  return rel[0];
}

const failures = [];
const fail = (file, line, msg) => failures.push(`${relative(root, file)}:${line}: ${msg}`);

for (const file of walk(srcDir)) {
  const isCode = /\.(ts|tsx)$/.test(file);
  const isCss = file.endsWith('.css');
  if (!isCode && !isCss) continue;
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n');
  const mod = moduleOf(file);
  const relFile = relative(root, file).split(sep).join('/');
  const colorExempt = mod === 'tokens' || mod === 'styles' || COLOR_FILES.has(relFile);
  const isTest = /\.test\.tsx?$/.test(file);

  // line range of browserStorage() in the storage file: from its declaration to the closing brace at column 0
  let storageFrom = -1;
  let storageTo = -1;
  if (relFile === STORAGE_FILE) {
    storageFrom = lines.findIndex((l) => STORAGE_FN.test(l));
    storageTo = storageFrom < 0 ? -1 : lines.findIndex((l, i) => i > storageFrom && l === '}');
  }
  let inBlockComment = false;

  lines.forEach((line, i) => {
    if (isCode && !isTest) {
      // comments and strings may mention localStorage; only code references count
      let code = line;
      if (inBlockComment) {
        const end = code.indexOf('*/');
        if (end < 0) code = '';
        else {
          inBlockComment = false;
          code = code.slice(end + 2);
        }
      }
      code = code.replace(/\/\*.*?\*\//g, '');
      const open = code.indexOf('/*');
      if (open >= 0) {
        inBlockComment = true;
        code = code.slice(0, open);
      }
      code = code.replace(/\/\/.*$/, '').replace(/'[^']*'|"[^"]*"|`[^`]*`/g, "''");
      const inAllowed = i >= storageFrom && storageFrom >= 0 && i <= storageTo;
      if (BARE_STORAGE.test(code) && !inAllowed) fail(file, i + 1, 'bare localStorage/sessionStorage (use the storage adapter; only browserStorage() may touch it)');
    }
    if (line.includes('alvo-kit')) fail(file, i + 1, 'the string "alvo-kit" is banned in src');
    if (isCode) {
      // strip line comments for API checks
      const code = line.replace(/\/\/.*$/, '');
      for (const [re, msg] of BANNED) if (re.test(code)) fail(file, i + 1, msg);
    }
    if (!colorExempt && !isTest) for (const [re, msg] of COLOR) if (re.test(line)) fail(file, i + 1, msg);
  });

  if (!isCode) continue;
  const importRe = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g;
  for (const m of text.matchAll(importRe)) {
    const spec = m[1] || m[2] || m[3];
    const line = text.slice(0, m.index).split('\n').length;
    if (/^jody-kit(\/|$)/.test(spec)) {
      fail(file, line, `self-import "${spec}" in src: use a relative path`);
      continue;
    }
    if (NO_REACT.includes(mod) && /^(react|react-dom)(\/|$)/.test(spec)) fail(file, line, `${mod} must not import React`);
    if (!spec.startsWith('.')) continue;
    const target = resolve(dirname(file), spec);
    const relTarget = relative(root, target).split(sep);
    if (['stories', 'playground', 'fixtures'].includes(relTarget[0])) {
      fail(file, line, `src must not import from ${relTarget[0]}/`);
      continue;
    }
    if (relTarget[0] !== 'src') {
      fail(file, line, `import outside src: ${spec}`);
      continue;
    }
    const targetMod = moduleOf(target);
    if (targetMod === mod) continue;
    const allowed = LAYERS[mod];
    if (allowed === undefined) {
      fail(file, line, `module "${mod}" has no entry in LAYERS (scripts/check-src.mjs)`);
      continue;
    }
    if (allowed === null) continue;
    if (targetMod === 'devtools') fail(file, line, 'only devtools may import devtools');
    else if (!allowed.includes(targetMod)) fail(file, line, `layering: ${mod} may not import ${targetMod}`);
  }
}

if (failures.length) {
  console.error(`check-src: ${failures.length} problem(s)\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log('check-src: ok');
