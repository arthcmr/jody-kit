// check:alvo-swap (docs/05 section 4): reads jody-app READ-ONLY, finds everything it takes from alvo-kit, and fails when
// jody-kit has no mapped equivalent. Strict by default: any unmapped symbol, prop, CSS rule or token is a failure.
//
//   1. Symbols   every `import { X } from 'alvo-kit/<sub>'` has a row in scripts/alvo-swap.map.json and the mapped jody-kit
//                subpath exports the mapped name (read from the built dist/*.d.ts, so run `npm run build` first).
//   2. Props     every JSX attribute at every call site exists on the kit component's props, and a string literal
//                value is assignable to the prop's type (so variant="ghost" is checked against the kit's union).
//   3. CSS       Tailwind runs three times over every class-like string in jody-app's extension/src: with the app's own
//                config and alvo's preset, with no preset, and with the jody-kit preset. A rule that alvo's preset adds
//                (classes, utilities, base rules) must come out of the kit preset with the same selector and the same
//                declarations. Differences are listed; each must be in the map's `css.accepted` with a reason.
//   4. Tokens    every CSS variable alvo's tokens.css defines (the app's generated kit-tokens.css) and the app uses must be
//                defined by jody-kit's tokens.css, in the light and dark blocks; the exact selectors gen-config.mjs cuts.
//
// Usage: node scripts/check-alvo-swap.mjs [--verbose] [--lenient]
//   --verbose  print every mapped item, not only problems
//   --lenient  exit 0 with a notice when jody-app is not on disk (default: that is a failure)
// Env: JODY_APP_DIR overrides the jody-app path (default ../jody-app next to this repo).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const require = createRequire(join(root, 'package.json'));
const ts = require('typescript');
const postcss = require('postcss');
const tailwind = require('tailwindcss');

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const lenient = args.includes('--lenient');
const APP = resolve(process.env.JODY_APP_DIR || join(root, '..', 'jody-app'));
const EXT = join(APP, 'extension');
const map = JSON.parse(readFileSync(join(root, 'scripts/alvo-swap.map.json'), 'utf8'));

if (!existsSync(join(EXT, 'src'))) {
  const msg = `check:alvo-swap: jody-app not found at ${APP} (set JODY_APP_DIR)`;
  console[lenient ? 'log' : 'error'](msg);
  process.exit(lenient ? 0 : 1);
}
if (!existsSync(join(root, 'dist/primitives/index.d.ts'))) {
  console.error('check:alvo-swap: dist/ is missing, run npm run build first');
  process.exit(1);
}

const failures = [];
const notes = [];
const fail = (area, what) => failures.push(`${area}: ${what}`);
const section = (t) => console.log(`\n== ${t}`);
const walk = (d) =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const rel = (f) => f.slice(APP.length + 1);

// ---- the app's sources ---------------------------------------------------------------------------------------------
const srcFiles = walk(join(EXT, 'src')).filter((f) => /\.(jsx?|css|html)$/.test(f) && !/\.test\./.test(f));
const htmlFiles = ['index.html', 'popup.html', 'offscreen.html'].map((f) => join(EXT, f)).filter(existsSync);
const textOf = new Map([...srcFiles, ...htmlFiles].map((f) => [f, readFileSync(f, 'utf8')]));
const codeFiles = [...textOf.keys()].filter((f) => /\.jsx?$/.test(f));

// ---- 1 and 2. symbols and props ------------------------------------------------------------------------------------
section('1. symbols and 2. props');
/** { sub, name, local, file, line, attrs: [{name, literal?}], spread: boolean }[] */
const imports = [];
const usages = [];
for (const file of codeFiles) {
  const text = textOf.get(file);
  if (!text.includes('alvo-kit')) continue;
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JSX);
  const locals = new Map();
  sf.forEachChild((n) => {
    if (!ts.isImportDeclaration(n) || !ts.isStringLiteral(n.moduleSpecifier)) return;
    const spec = n.moduleSpecifier.text;
    if (!/^alvo-kit(\/|$)/.test(spec)) return;
    const b = n.importClause?.namedBindings;
    const line = sf.getLineAndCharacterOfPosition(n.getStart()).line + 1;
    if (!b || !ts.isNamedImports(b)) {
      imports.push({
        sub: spec,
        name: n.importClause?.name?.text ?? '*',
        file,
        line,
        shape: 'default or namespace import',
      });
      return;
    }
    for (const e of b.elements) {
      const name = (e.propertyName ?? e.name).text;
      locals.set(e.name.text, name);
      imports.push({ sub: spec, name, local: e.name.text, file, line });
    }
  });
  const visit = (n) => {
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
      const tag = n.tagName.getText(sf);
      if (locals.has(tag)) {
        const attrs = [];
        let spread = false;
        for (const a of n.attributes.properties) {
          if (ts.isJsxSpreadAttribute(a)) spread = true;
          else {
            const lit = a.initializer && ts.isStringLiteral(a.initializer) ? a.initializer.text : undefined;
            attrs.push({ name: a.name.getText(sf), literal: lit });
          }
        }
        usages.push({
          sub: imports.find((i) => i.local === tag && i.file === file).sub,
          name: locals.get(tag),
          file,
          line: sf.getLineAndCharacterOfPosition(n.getStart()).line + 1,
          attrs,
          spread,
        });
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}

// The kit's types, from the built d.ts.
const KIT_SUBS = Object.keys(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).exports)
  .filter((k) => k !== './package.json')
  .map((k) => k.slice(2));
const program = ts.createProgram({
  rootNames: [
    join(root, 'dist/primitives/index.d.ts'),
    join(root, 'dist/overlays/index.d.ts'),
    join(root, 'dist/shortcuts/index.d.ts'),
    ...Object.values(map.symbols)
      .map((m) => join(root, 'dist', m.to.replace(/^jody-kit\//, ''), 'index.d.ts'))
      .filter(existsSync),
  ],
  options: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    types: [],
  },
});
const checker = program.getTypeChecker();
const kitExport = (sub, name) => {
  const file = program.getSourceFile(join(root, 'dist', sub.replace(/^jody-kit\//, ''), 'index.d.ts'));
  const sym = file && checker.getSymbolAtLocation(file);
  return sym ? checker.getExportsOfModule(sym).find((e) => e.name === name) : undefined;
};
const propsOf = (sym) => {
  const t = checker.getTypeOfSymbol(sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym);
  const sig = t.getCallSignatures()[0] ?? t.getConstructSignatures()[0];
  const param = sig?.getParameters()[0];
  return param ? checker.getTypeOfSymbol(param) : null;
};

const rows = [];
for (const imp of imports) {
  const where = `${rel(imp.file)}:${imp.line}`;
  if (imp.shape) {
    fail('symbols', `${where} ${imp.sub}: ${imp.shape} cannot be mapped`);
    continue;
  }
  const entry = map.symbols[imp.sub];
  const to = entry?.names?.[imp.name] ?? (entry?.names && imp.name in entry.names ? entry.names[imp.name] : undefined);
  if (!entry || to === undefined) {
    fail('symbols', `${where} ${imp.sub} { ${imp.name} } has no row in scripts/alvo-swap.map.json`);
    continue;
  }
  const [kitName, note] = [to || imp.name, ''];
  const sym = kitExport(entry.to, kitName);
  if (!sym) {
    fail(
      'symbols',
      `${where} ${imp.sub} { ${imp.name} } maps to ${entry.to} { ${kitName} } but the built types do not export it`,
    );
    continue;
  }
  rows.push(`${imp.sub} { ${imp.name} } -> ${entry.to} { ${kitName} }${note}`);
}
const uniq = [...new Set(rows)];
console.log(
  `${imports.length} imports in ${new Set(imports.map((i) => i.file)).size} files, ${uniq.length} distinct symbols`,
);
if (verbose) console.log(uniq.map((r) => `  ${r}`).join('\n'));

let propChecks = 0;
let spreads = 0;
for (const u of usages) {
  const entry = map.symbols[u.sub];
  const to = entry?.names?.[u.name];
  const sym = entry && kitExport(entry.to, to || u.name);
  const props = sym && propsOf(sym);
  if (!props) continue;
  if (u.spread) spreads++;
  for (const a of u.attrs) {
    propChecks++;
    const where = `${rel(u.file)}:${u.line} <${u.name} ${a.name}>`;
    if (/^(data|aria)-/.test(a.name) || a.name === 'key' || a.name === 'ref') continue;
    const mapped = entry.props?.[`${u.name}.${a.name}`];
    const p = props.getProperty(mapped || a.name);
    if (!p) {
      fail('props', `${where}: the kit's ${u.name} has no prop "${mapped || a.name}"`);
      continue;
    }
    if (a.literal !== undefined) {
      const lit = checker.getStringLiteralType(a.literal);
      const pt = checker.getTypeOfSymbol(p);
      if (!checker.isTypeAssignableTo(lit, pt))
        fail('props', `${where}="${a.literal}" is not accepted by the kit (type ${checker.typeToString(pt)})`);
    }
  }
}
console.log(
  `${usages.length} JSX call sites, ${propChecks} attributes checked against the kit's types (${spreads} call sites also spread props: not checkable)`,
);

// ---- 3. CSS: classes, utilities and base rules ---------------------------------------------------------------------
section('3. css (Tailwind with the app config: alvo preset vs jody-kit preset)');
const candidates = new Set();
for (const text of textOf.values())
  for (const m of text.matchAll(/[^<>"'`\s]*[^<>"'`\s:]|[^<>"'`\s.]*\[[^<>"'`\s]*\][^<>"'`\s]*/g)) candidates.add(m[0]);
const appCfg = (await import(pathToFileURL(join(EXT, 'tailwind.config.js')).href)).default;
const { presets: alvoPresets, ...bareCfg } = appCfg;
const kitPreset = require(join(root, 'tailwind-preset.cjs'));
const quiet = (fn) => {
  const w = console.warn;
  console.warn = () => {};
  return fn().finally(() => {
    console.warn = w;
  });
};
const run = (cfg) =>
  quiet(() =>
    postcss([tailwind({ ...cfg, content: [{ raw: [...candidates].join(' ') }] })])
      .process('@tailwind base;@tailwind components;@tailwind utilities;', { from: undefined })
      .then((r) => r.root),
  );
const keyed = (root_) => {
  const m = new Map();
  root_.walkRules((r) => {
    const ctx = r.parent?.type === 'atrule' ? `@${r.parent.name} ${r.parent.params} ` : '';
    const key = ctx + r.selector.replace(/\s+/g, ' ');
    const decls = r.nodes
      .filter((n) => n.type === 'decl')
      .map((d) => `${d.prop}:${d.value.replace(/\s+/g, ' ')}`)
      .join(';');
    m.set(key, m.has(key) ? `${m.get(key)};${decls}` : decls);
  });
  return m;
};
const alvoRules = keyed(await run(appCfg));
const bareRules = keyed(await run(bareCfg));
const kitRules = keyed(await run({ ...appCfg, presets: [kitPreset] }));
// alvo's preset registers its own @keyframes unconditionally; they matter only when the app names them (alvo's own
// components use them, and those are replaced by kit components).
const appText = [...textOf.values()].join('\n');
let keyframesSkipped = 0;
const supplied = [...alvoRules].filter(([k, v]) => {
  if (bareRules.get(k) === v) return false;
  const kf = k.match(/^@keyframes ([\w-]+) /);
  if (kf && !appText.includes(kf[1])) return !!++keyframesSkipped && false;
  return true;
});
const renamed = map.css?.renamed ?? {};
const accepted = map.css?.accepted ?? {};
let same = 0;
const used = new Set();
for (const [k, v] of supplied) {
  const to = renamed[k] ?? k;
  const got = kitRules.get(to);
  if (got === undefined) {
    if (accepted[k]) used.add(k);
    else fail('css', `alvo's preset supplies \`${k}\` (used by jody-app) and the kit preset emits nothing for it`);
  } else if (got !== v) {
    if (accepted[k]) used.add(k);
    else fail('css', `\`${k}\` differs: alvo {${v.slice(0, 160)}} vs kit {${got.slice(0, 160)}}`);
  } else same++;
}
for (const k of Object.keys(accepted))
  if (!used.has(k)) fail('css', `map css.accepted has a stale entry "${k}" (the rule now matches or is not used)`);
console.log(
  `${supplied.length} rules come from alvo's preset for what jody-app writes: ${same} identical in the kit, ${used.size} accepted differences, ${supplied.length - same - used.size} problems`,
);
console.log(`(${keyframesSkipped} alvo @keyframes rules are not named anywhere in jody-app and are left out)`);
for (const k of used) console.log(`  accepted: ${k}: ${accepted[k]}`);
// Rules the kit preset emits for the app's classes that alvo's preset does not (or emits differently): extra kit output.
const suppliedKeys = new Set(supplied.map(([k]) => k));
const kitExtra = [...kitRules].filter(
  ([k, v]) => alvoRules.get(k) !== v && !suppliedKeys.has(k) && !/^@keyframes /.test(k),
);
if (kitExtra.length) {
  notes.push(
    `${kitExtra.length} rules in the kit's output for jody-app's classes are absent from or different in alvo's (kit additions: ${kitExtra
      .slice(0, 6)
      .map(([k]) => k.slice(0, 40))
      .join(', ')} ...)`,
  );
  if (verbose) for (const [k, v] of kitExtra) console.log(`  kit-only: ${k} {${v.slice(0, 120)}}`);
}

// ---- 4. tokens -----------------------------------------------------------------------------------------------------
section('4. tokens (CSS variables)');
const tokensFile = join(EXT, 'src/newtab/generated/kit-tokens.css');
const defined = (cssText, selector) => {
  const out = new Set();
  postcss.parse(cssText).walkRules((r) => {
    if (r.selector.replace(/\s+/g, ' ').trim() === selector) r.walkDecls(/^--/, (d) => out.add(d.prop));
  });
  return out;
};
const SEL = { light: ':root', dark: ":root[data-theme='dark']" };
const alvoTokens = readFileSync(tokensFile, 'utf8');
const kitTokens = readFileSync(join(root, 'dist/tokens.css'), 'utf8');
const tokenRenamed = map.tokens?.renamed ?? {};
const tokenAccepted = map.tokens?.accepted ?? {};
const contract = { light: defined(alvoTokens, SEL.light), dark: defined(alvoTokens, SEL.dark) };
for (const [mode, sel] of Object.entries(SEL))
  if (!defined(kitTokens, sel).size)
    fail('tokens', `dist/tokens.css has no \`${sel} {\` block: scripts/gen-config.mjs cuts it by that exact selector`);
const usedVars = new Set();
for (const [file, text] of textOf)
  if (!file.endsWith('kit-tokens.css')) for (const m of text.matchAll(/var\(\s*(--[\w-]+)/g)) usedVars.add(m[1]);
// variables read by the rules alvo's preset emitted for the app's classes
for (const [, v] of alvoRules) for (const m of v.matchAll(/var\(\s*(--[\w-]+)/g)) usedVars.add(m[1]);
const allContract = new Set([...contract.light, ...contract.dark]);
const kitHas = { light: defined(kitTokens, SEL.light), dark: defined(kitTokens, SEL.dark) };
let covered = 0;
const usedFromAlvo = [...usedVars].filter((v) => allContract.has(v));
for (const v of usedFromAlvo) {
  const to = tokenRenamed[v] ?? v;
  const modes = Object.keys(SEL).filter((m) => contract[m].has(v));
  const missing = modes.filter((m) => !kitHas[m].has(to));
  if (!missing.length) covered++;
  else if (tokenAccepted[v]) covered++;
  else
    fail(
      'tokens',
      `${v} (defined by alvo's tokens.css, used by jody-app) is not defined in jody-kit's tokens.css for ${missing.join(' and ')}${to !== v ? ` (mapped to ${to})` : ''}`,
    );
}
const unusedMissing = [...allContract].filter(
  (v) => !usedVars.has(v) && !kitHas.light.has(tokenRenamed[v] ?? v) && !kitHas.dark.has(tokenRenamed[v] ?? v),
);
console.log(
  `alvo's tokens.css defines ${allContract.size} variables; jody-app uses ${usedFromAlvo.length} of them, ${covered} are defined in jody-kit (light and dark where alvo has both)`,
);
if (unusedMissing.length)
  notes.push(
    `${unusedMissing.length} alvo token(s) that jody-app does not use have no kit equivalent: ${unusedMissing.join(' ')}`,
  );
if (verbose) console.log(`  used: ${usedFromAlvo.join(' ')}`);

// ---- result --------------------------------------------------------------------------------------------------------
for (const n of notes) console.log(`note: ${n}`);
if (failures.length) {
  console.error(`\ncheck:alvo-swap FAILED (${failures.length}):\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(
  '\ncheck:alvo-swap: ok, every alvo-kit symbol, prop, CSS rule and token jody-app uses has a jody-kit equivalent',
);
