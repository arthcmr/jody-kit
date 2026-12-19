import { lazy, Suspense, useState } from 'react';
import { Button } from 'jody-kit/primitives';
import { applyTheme } from 'jody-kit/tokens';

const Lazy = lazy(() => import('./Lazy.jsx'));
const BoardSmoke = lazy(() => import('./BoardSmoke.jsx'));
// scripts/test-consumers.mjs writes subpaths.gen.js (one import per kit subpath); it builds as its own lazy chunk.
const generated = import.meta.glob('./*.gen.js');
window.__jkLoadSubpaths = () => Promise.all(Object.values(generated).map((load) => load()));

export function App() {
  const [dark, setDark] = useState(false);
  const [count, setCount] = useState(0);
  const [more, setMore] = useState(false);
  const [board, setBoard] = useState(false);
  return (
    <main className="flex flex-col items-start gap-3 p-6" data-app="ready">
      <Button variant="primary" onClick={() => setCount((c) => c + 1)}>
        Clicked {count}
      </Button>
      <Button
        variant="ink"
        shape="pill"
        onClick={() => {
          applyTheme(dark ? 'light' : 'dark');
          setDark(!dark);
        }}
      >
        Toggle theme
      </Button>
      <Button variant="outline" onClick={() => setMore(true)}>
        Load more
      </Button>
      <Button variant="outline" onClick={() => setBoard(true)}>
        Open board
      </Button>
      {board && (
        <Suspense fallback={null}>
          <BoardSmoke />
        </Suspense>
      )}
      {more && (
        <Suspense fallback={null}>
          <Lazy />
        </Suspense>
      )}
    </main>
  );
}
