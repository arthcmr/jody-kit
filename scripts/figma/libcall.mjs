// Write the calls that store the builder library in the Figma file.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { wrap } from './wrap.mjs';
const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const min = (s) => s.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//')).join('\n');
for (const k of ['lib1', 'lib2']) {
  const src = min(readFileSync(new URL('./' + k + '.js', import.meta.url), 'utf8'));
  const code = wrap(`const H=${hash(src)};const src=${JSON.stringify(src)};let h=2166136261;for(let i=0;i<src.length;i++){h^=src.charCodeAt(i);h=Math.imul(h,16777619);}if((h>>>0)!==H)throw new Error('HASH_MISMATCH: the text differs from the file it was copied from. Nothing was changed. Send this file again, exactly.');figma.root.setSharedPluginData('jody_kit','${k}',src);return {key:'${k}',len:figma.root.getSharedPluginData('jody_kit','${k}').length,ok:true};`);
  mkdirSync(new URL('./calls/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`./calls/0${k === 'lib1' ? 1 : 2}-${k}.js`, import.meta.url), code);
  console.log(k, 'src', src.length, 'call', code.length);
}
