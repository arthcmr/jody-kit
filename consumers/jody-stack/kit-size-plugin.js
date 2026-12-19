// Test-only plugin: writes kit-size.json into the build, the gzip size of the jody-kit code inside each chunk, so
// scripts/test-consumers.mjs can assert the kit's share of the initial JS without guessing from whole-chunk sizes.
// Each kit module's rendered code is minified with esbuild and the pieces are gzipped together.
import { gzipSync } from 'node:zlib';
import { transform } from 'esbuild';

export function kitSize() {
  return {
    name: 'kit-size',
    async generateBundle(_, bundle) {
      const out = {};
      for (const [file, chunk] of Object.entries(bundle)) {
        if (chunk.type !== 'chunk') continue;
        const parts = Object.entries(chunk.modules)
          .filter(([id]) => /[/\\]node_modules[/\\]jody-kit[/\\]/.test(id))
          .map(([, m]) => m.code ?? '');
        if (!parts.length) continue;
        const { code } = await transform(parts.join('\n'), { minify: true, loader: 'js', target: 'chrome120' });
        out[file] = { modules: parts.length, gzip: gzipSync(code, { level: 9 }).length };
      }
      this.emitFile({ type: 'asset', fileName: 'kit-size.json', source: JSON.stringify(out) });
    },
  };
}
