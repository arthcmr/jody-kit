// Scans fixtures/, stories/ and playground/ source for real-looking data: emails outside example.com/.org/.net,
// phone numbers, API-key style tokens and banned names. Exits 1 on a hit.
// Usage: node scripts/check-fixtures.mjs [--allow scripts/check-fixtures.allow.json] [dir ...]
// Allowlist file: JSON array of { "file": "path/relative/to/repo", "rule": "email|phone|token|name", "match": "substring" }.
// "rule" and "match" are optional; an entry with only "file" silences that whole file.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ALLOWED_EMAIL_DOMAINS = ['example.com', 'example.org', 'example.net'];

/** @type {{ rule: string, re: RegExp, ok?: (m: RegExpExecArray) => boolean }[]} */
export const RULES = [
  {
    rule: 'email',
    re: /[A-Za-z0-9._%+-]+@((?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,})/g,
    ok: (m) => ALLOWED_EMAIL_DOMAINS.includes((m[1] ?? '').toLowerCase()),
  },
  { rule: 'phone', re: /(?<![\w.])(?:\+\d{1,3}[\s.-])?(?:\(\d{3}\)\s?|\d{3}[\s.-])\d{3}[\s.-]\d{4}(?!\d)/g },
  {
    rule: 'token',
    re: /\b(?:sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{16,}|gho_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,}|xox[abprs]-[A-Za-z0-9-]{8,}|AKIA[0-9A-Z]{16}|lin_api_[A-Za-z0-9]{16,}|ntn_[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{30,})/g,
  },
  { rule: 'name', re: /\b(?:Arthur|Guile|arthcmr)\b/gi },
];

const TEXT_EXT = /\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs|json|md|mdx|css|html|snap)$/;
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'storybook-static', 'playground-dist']);
const DEFAULT_ALLOW = 'scripts/check-fixtures.allow.json';

/** @param {string} dir @param {string[]} out */
function walk(dir, out) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (TEXT_EXT.test(name)) out.push(full);
  }
  return out;
}

/** Finds forbidden patterns in a text. Returns [{ rule, match, line }]. */
export function scanText(text) {
  const hits = [];
  for (const { rule, re, ok } of RULES) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      if (ok?.(m)) continue;
      hits.push({ rule, match: m[0], line: text.slice(0, m.index).split('\n').length });
    }
  }
  return hits;
}

function loadAllow(path) {
  const full = resolve(ROOT, path);
  if (!existsSync(full)) return [];
  return JSON.parse(readFileSync(full, 'utf8'));
}

/** Scans directories (relative to the repo root) and returns un-allowed hits. */
export function scanDirs(dirs, allow = []) {
  const found = [];
  for (const d of dirs) {
    for (const file of walk(resolve(ROOT, d), [])) {
      const rel = relative(ROOT, file).split(sep).join('/');
      const text = readFileSync(file, 'utf8');
      for (const h of scanText(text)) {
        const allowed = allow.some(
          (a) => a.file === rel && (!a.rule || a.rule === h.rule) && (!a.match || h.match.includes(a.match)),
        );
        if (!allowed) found.push({ file: rel, ...h });
      }
    }
  }
  return found;
}

function main() {
  const args = process.argv.slice(2);
  let allowPath = DEFAULT_ALLOW;
  const dirs = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--allow') allowPath = args[++i] ?? DEFAULT_ALLOW;
    else dirs.push(args[i]);
  }
  const targets = dirs.length ? dirs : ['fixtures', 'stories', 'playground'];
  const hits = scanDirs(targets, loadAllow(allowPath));
  if (hits.length) {
    for (const h of hits) console.error(`${h.file}:${h.line}  [${h.rule}] ${h.match}`);
    console.error(`check-fixtures: ${hits.length} forbidden pattern(s) found`);
    process.exit(1);
  }
  console.log(`check-fixtures: clean (${targets.join(', ')})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
