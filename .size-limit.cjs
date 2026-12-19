// Per-subpath gzip budgets (docs/02 section 5). Peers are not counted. Entries come from package.json "exports", so a
// new subpath without a BUDGETS row fails `npm run size` loudly (no default). Each row is measured size plus about 10%,
// rounded up; the table and the reasoning are in docs/size-baseline.md. `import: '*'` measures the whole subpath, the
// worst case: an app that imports only a few names pays less, because the package is tree-shakable (sideEffects: css only).
const pkg = require('./package.json');

const BUDGETS = {
  './primitives': '9.8 kB',
  './forms': '30.5 kB',
  './filters': '21.3 kB',
  './overlays': '14.3 kB',
  './feedback': '10.8 kB',
  './shortcuts': '7.9 kB',
  './navigation': '41.3 kB',
  './icons': '34.1 kB',
  './charts': '19.8 kB',
  './table': '16.5 kB',
  './chat': '21.2 kB',
  './board': '71.7 kB',
  './board/core': '53.1 kB',
  './board/handles': '51.1 kB',
  './board/boot': '3 kB',
  './board/compat': '3 kB',
  './board/full': '246.8 kB',
  './items': '79 kB',
  './widgets': '102.2 kB',
  './exec': '88.6 kB',
  './media/model': '2.4 kB',
  './agent': '8.2 kB',
  './surfaces': '23.8 kB',
  './devtools': '8.8 kB',
  './fixtures': '13.9 kB',
  './fixtures/exec': '50.1 kB',
  './tokens': '6 kB',
};
const PEERS = ['react', 'react-dom', 'react/jsx-runtime', 'lucide-react', 'three', 'jody-kit'];

const entries = Object.entries(pkg.exports)
  .filter(([, v]) => typeof v === 'object' && v.import)
  .map(([name, v]) => {
    if (!BUDGETS[name]) throw new Error(`.size-limit.cjs: no budget for export ${name}; add a row after measuring it`);
    return {
      name: `jody-kit${name.slice(1)}`,
      path: v.import,
      import: '*',
      gzip: true,
      limit: BUDGETS[name],
      ignore: PEERS,
    };
  });

// What the app's boot entry really imports from board/boot (the painter), not the snapshot builder that runs on save.
entries.push({
  name: 'jody-kit/board/boot (paint path)',
  path: pkg.exports['./board/boot'].import,
  import: '{ paintBoot, parseBootSnapshot }',
  gzip: true,
  limit: '1.2 kB',
  ignore: PEERS,
});

module.exports = entries;
