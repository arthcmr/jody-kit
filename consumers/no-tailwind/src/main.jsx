import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import 'jody-kit/tokens.css';
import 'jody-kit/styles.css';
import 'jody-kit/aliases.css';
import { Button } from 'jody-kit/primitives';
import { applyTheme } from 'jody-kit/tokens';

function App() {
  const [count, setCount] = useState(0);
  const [dark, setDark] = useState(false);
  return (
    <main style={{ display: 'flex', gap: 8, padding: 24 }} data-app="ready">
      <Button variant="primary" onClick={() => setCount((c) => c + 1)}>
        Clicked {count}
      </Button>
      <Button
        variant="ink"
        onClick={() => {
          applyTheme(dark ? 'light' : 'dark');
          setDark(!dark);
        }}
      >
        Toggle theme
      </Button>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
