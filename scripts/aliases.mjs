// Dev-time resolution of `jody-kit/<subpath>` to source, shared by Storybook, Vitest and the playground.
// Keep in step with package.json "exports" and tsconfig.json "paths". Order matters: specific entries first.
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

/** @returns {{ find: RegExp, replacement: string }[]} */
export function kitAliases() {
  return [
    { find: /^jody-kit\/board$/, replacement: resolve(root, 'src/board/react/index.ts') },
    { find: /^jody-kit\/fixtures\/exec$/, replacement: resolve(root, 'fixtures/exec/index.ts') },
    { find: /^jody-kit\/fixtures$/, replacement: resolve(root, 'fixtures/index.ts') },
    { find: /^jody-kit\/tokens\.css$/, replacement: resolve(root, 'src/tokens/tokens.css') },
    { find: /^jody-kit\/styles\.css$/, replacement: resolve(root, 'src/styles/index.css') },
    { find: /^jody-kit\/tailwind-preset$/, replacement: resolve(root, 'tailwind-preset.cjs') },
    { find: /^jody-kit\/(.+)$/, replacement: resolve(root, 'src/$1/index.ts') },
  ];
}
