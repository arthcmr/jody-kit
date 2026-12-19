// Turn tokens.json (from export-tokens.mjs) into the use_figma call(s) that create variables and styles.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { wrap } from './wrap.mjs';
const t = JSON.parse(readFileSync(process.argv[2] || new URL('./generated/tokens.json', import.meta.url), 'utf8'));
const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const h2 = (n) => Math.round(n * 255).toString(16).padStart(2, '0').toUpperCase();
const hx = (c) => '#' + h2(c.r) + h2(c.g) + h2(c.b) + (c.a >= 0.996 ? '' : h2(c.a));
const TY = { COLOR: 'C', FLOAT: 'F', STRING: 'S' };
const W = { Thin: 'Thin', 'Extra Light': 'ExtraLight', Light: 'Light', Regular: 'Regular', Medium: 'Medium', 'Semi Bold': 'SemiBold', Bold: 'Bold', 'Extra Bold': 'ExtraBold', Black: 'Black' };
const collections = t.collections.map((c) => ({
  name: c.name,
  modes: c.modes,
  vars: c.vars || c.variables.map((v) => {
    const row = [v.name, TY[v.type], v.scopes, v.css && v.css.startsWith('--') ? v.css : '', c.modes.map((m) => (v.type === 'COLOR' ? hx(v.values[m]) : v.values[m]))];
    if (v.aliasOf || v.description) row.push(v.aliasOf || 0);
    if (v.description && !/^Alias of/.test(v.description)) row.push(v.description.slice(0, 120));
    return row;
  }),
}));
// the semantic tokens the executive cards use come first, so colour matching prefers them
const FIRST = /^(state\/(good|warn|crit|neutral)(-soft|-ink)?|attention\/.*|heat\/.*|viz\/plan)$/;
for (const c of collections) if (c.name === 'Color') c.vars = [...c.vars.filter((v) => FIRST.test(v[0])), ...c.vars.filter((v) => !FIRST.test(v[0]))];
const text = t.textStyles.map((s) => ['Type scale/' + s.name, s.fontFamily, s.fontFamily === 'Libre Franklin' ? W[s.fontStyle] || s.fontStyle : s.fontStyle, s.fontSize, s.lineHeight, s.letterSpacing || 0]);
const effects = t.effectStyles.map((s) => [s.name, s.layers.map((l) => [l.x, l.y, l.blur, l.spread, hx(l.color), l.type === 'INNER_SHADOW' ? 1 : 0])]);
const LOADER = "const AF=Object.getPrototypeOf(async function(){}).constructor;const g=(k)=>figma.root.getSharedPluginData('jody_kit',k);const L=await new AF('figma',g('lib1')+'\\n'+g('lib2'))(figma);";
const parts = [];
// split collections so each call stays under the limit
let cur = { collections: [], text: [], effects: [] };
const size = (o) => JSON.stringify(o).length;
for (const c of collections) {
  let vars = c.vars.slice();
  while (vars.length) {
    const room = 40000 - size(cur);
    let n = vars.length;
    while (n > 0 && size({ ...c, vars: vars.slice(0, n) }) > room) n = Math.floor(n * 0.8);
    if (n === 0) {
      parts.push(cur);
      cur = { collections: [], text: [], effects: [] };
      continue;
    }
    cur.collections.push({ name: c.name, modes: c.modes, vars: vars.slice(0, n) });
    vars = vars.slice(n);
  }
}
cur.text = text;
cur.effects = effects;
parts.push(cur);
parts.forEach((T, i) => {
  const code = `const H=${hash(JSON.stringify(T))};const T=${JSON.stringify(T)};${LOADER}return await L.tokens(T,H);`;
  mkdirSync(new URL('./calls/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`./calls/0${3 + i}-tokens.js`, import.meta.url), wrap(code));
  console.log('tokens call', i, code.length, 'vars', T.collections.reduce((a, c) => a + c.vars.length, 0), 'text', T.text.length, 'effects', T.effects.length);
});
