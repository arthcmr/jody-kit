// Dist scan (docs/02 section 5, docs/06 section 8): banned APIs, eval, dynamic script injection, router packages,
// and top-level side effects in the built JS. Run after `npm run build`. Exit 1 on any hit.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { bannedHits } from './banned.mjs';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
if (!existsSync(dist)) {
  console.error('check-dist: dist/ is missing, run npm run build first');
  process.exit(1);
}


function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** Top-level statements that run code on import. Declarations and imports/exports are fine. */
function sideEffects(file, text) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
  const hits = [];
  for (const st of sf.statements) {
    if (ts.isExpressionStatement(st)) {
      // "use strict" style directives are harmless
      if (ts.isStringLiteral(st.expression)) continue;
      hits.push(st.getText(sf).slice(0, 80));
    } else if (ts.isIfStatement(st) || ts.isForStatement(st) || ts.isWhileStatement(st) || ts.isTryStatement(st)) {
      hits.push(st.getText(sf).slice(0, 80));
    }
  }
  return hits;
}

const failures = [];
let files = 0;
for (const file of walk(dist)) {
  if (!file.endsWith('.js')) continue;
  files++;
  const text = readFileSync(file, 'utf8');
  const rel = relative(root, file);
  for (const what of bannedHits(text, relative(dist, file))) failures.push(`${rel}: ${what}`);
  for (const hit of sideEffects(file, text)) failures.push(`${rel}: top-level side effect: ${hit}`);
}

if (failures.length) {
  console.error(`check-dist: ${failures.length} problem(s)\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`check-dist: ok (${files} files)`);
