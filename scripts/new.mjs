// Scaffolds a component or widget with source, test and story, and adds it to the subpath index and FEATURE_MAP.
// Usage: npm run new:component -- <Name> [module=primitives]
//        npm run new:widget -- <Name>               (module widgets)
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const [kind, name, moduleArg] = process.argv.slice(2);
if (!['component', 'widget'].includes(kind) || !/^[A-Z][A-Za-z0-9]+$/.test(name || '')) {
  console.error('Usage: npm run new:component -- <PascalName> [module]   |   npm run new:widget -- <PascalName>');
  process.exit(1);
}
const mod = kind === 'widget' ? 'widgets' : moduleArg || 'primitives';
const srcDir = join(root, 'src', mod === 'board' ? 'board/react' : mod);
if (!existsSync(join(srcDir, 'index.ts'))) {
  console.error(`No subpath folder src/${mod} with an index.ts`);
  process.exit(1);
}
const kebab = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const title = mod
  .split('/')
  .map((s) => s[0].toUpperCase() + s.slice(1))
  .join(' ');
const files = {
  [join(srcDir, `${name}.tsx`)]: `import { forwardRef, type HTMLAttributes } from 'react';
import { cx } from '${mod.includes('/') ? '../../' : '../'}internal/cx';

export interface ${name}Props extends HTMLAttributes<HTMLDivElement> {
  /** Visual style. */
  variant?: 'default';
}

/** ${name}. TODO: one-line description and the jody-app source it comes from. */
export const ${name} = forwardRef<HTMLDivElement, ${name}Props>(function ${name}({ variant = 'default', className, ...rest }, ref) {
  return <div ref={ref} data-jk="${kebab}" data-variant={variant} className={cx('', className)} {...rest} />;
});
`,
  [join(srcDir, `${name}.test.tsx`)]: `import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { ${name} } from './${name}';

describe('${name}', () => {
  it('renders with its data-jk hook', () => {
    const { container } = render(<${name} />);
    expect(container.querySelector('[data-jk="${kebab}"]')).toBeInTheDocument();
  });
});
`,
  [join(root, 'stories', mod.replace('/', '-'), `${name}.stories.tsx`)]: `import type { Meta, StoryObj } from '@storybook/react-vite';
import { ${name} } from 'jody-kit/${mod}';

const meta = {
  title: '${title}/${name}',
  component: ${name},
} satisfies Meta<typeof ${name}>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
`,
};
for (const [file, body] of Object.entries(files)) {
  if (existsSync(file)) {
    console.error(`exists, skipped: ${file}`);
    continue;
  }
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, body);
  console.log(`created ${file.slice(root.length + 1)}`);
}
const index = join(srcDir, 'index.ts');
let idx = readFileSync(index, 'utf8').replace(/^export \{\};\n?/m, '');
idx += `export { ${name} } from './${name}';\nexport type { ${name}Props } from './${name}';\n`;
writeFileSync(index, idx);
appendFileSync(
  join(root, 'docs/FEATURE_MAP.md'),
  `| ${name} | \`jody-kit/${mod}\` | \`src/${mod}/${name}.tsx\` | \`stories/${mod.replace('/', '-')}/${name}.stories.tsx\` | \`src/${mod}/${name}.test.tsx\` | TODO | planned |\n`,
);
spawnSync(join(root, 'node_modules/.bin/prettier'), ['--write', ...Object.keys(files), index], { stdio: 'ignore' });
console.log(`exported from src/${mod}/index.ts, row added to docs/FEATURE_MAP.md (fill in the source column)`);
