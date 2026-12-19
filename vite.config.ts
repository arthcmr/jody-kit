import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

/**
 * Public JS subpaths: export name -> source entry (relative to the repo root).
 * To add a subpath: add it here, to package.json "exports" (types + import), and to LAYERS in scripts/check-src.mjs.
 * Only if it does not follow src/<name>/index.ts: also tsconfig.json "paths" and scripts/aliases.mjs.
 * .size-limit.cjs and scripts/test-consumers.mjs read package.json "exports" (set a budget in .size-limit.cjs).
 */
export const ENTRIES: Record<string, string> = {
  primitives: 'src/primitives/index.ts',
  forms: 'src/forms/index.ts',
  filters: 'src/filters/index.ts',
  overlays: 'src/overlays/index.ts',
  feedback: 'src/feedback/index.ts',
  shortcuts: 'src/shortcuts/index.ts',
  navigation: 'src/navigation/index.ts',
  icons: 'src/icons/index.ts',
  charts: 'src/charts/index.ts',
  table: 'src/table/index.ts',
  chat: 'src/chat/index.ts',
  board: 'src/board/react/index.ts',
  'board/core': 'src/board/core/index.ts',
  'board/handles': 'src/board/handles/index.ts',
  'board/boot': 'src/board/boot/index.ts',
  'board/compat': 'src/board/compat/index.ts',
  'board/full': 'src/board/full/index.ts',
  items: 'src/items/index.ts',
  widgets: 'src/widgets/index.ts',
  exec: 'src/exec/index.ts',
  'media/model': 'src/media/model/index.ts',
  agent: 'src/agent/index.ts',
  surfaces: 'src/surfaces/index.ts',
  devtools: 'src/devtools/index.ts',
  tokens: 'src/tokens/index.ts',
  fixtures: 'fixtures/index.ts',
  'fixtures/exec': 'fixtures/exec/index.ts',
};

const root = import.meta.dirname;
const gitCommit = (() => {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
})();
// Output names mirror the source path (board -> board/react/index.js), so dist matches src one to one.
const input = Object.fromEntries(
  Object.values(ENTRIES).map((file) => [file.replace(/^src\//, '').replace(/\.ts$/, ''), resolve(root, file)]),
);

const EXTERNAL = /^(react|react-dom|react\/jsx-runtime|react\/jsx-dev-runtime|lucide-react|three|jody-kit)(\/|$)/;

// Library build: ESM only, one output file per source module (tree-shakable), peers external. CSS is built separately.
export default defineConfig({
  plugins: [react({ jsxRuntime: 'automatic' })],
  define: { __JODY_KIT_COMMIT__: JSON.stringify(gitCommit) },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome120',
    sourcemap: false, // sources are not shipped; maps would point at missing files
    minify: false,
    cssCodeSplit: false,
    copyPublicDir: false,
    lib: { entry: input, formats: ['es'] },
    rollupOptions: {
      external: (id) => EXTERNAL.test(id),
      output: {
        preserveModules: true,
        preserveModulesRoot: 'src',
        entryFileNames: '[name].js',
      },
    },
  },
});
