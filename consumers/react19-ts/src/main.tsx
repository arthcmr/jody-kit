import { createRoot } from 'react-dom/client';
import { useRef, useState, type ReactNode } from 'react';
import { Button, type ButtonProps, type ButtonVariant } from 'jody-kit/primitives';
import { applyTheme, type Theme } from 'jody-kit/tokens';
import './index.css';

const variants: ButtonVariant[] = ['primary', 'ink', 'outline', 'link'];

function Labeled({ label, ...props }: ButtonProps & { label: ReactNode }) {
  return <Button {...props}>{label}</Button>;
}

function App() {
  const ref = useRef<HTMLButtonElement>(null);
  const [theme, setTheme] = useState<Theme>('light');
  const [count, setCount] = useState(0);
  return (
    <main className="flex gap-2 p-6" data-app="ready">
      <Button ref={ref} variant="primary" onClick={() => setCount((c) => c + 1)}>
        Clicked {count}
      </Button>
      <Button
        variant="ink"
        onClick={() => {
          const next: Theme = theme === 'light' ? 'dark' : 'light';
          applyTheme(next);
          setTheme(next);
        }}
      >
        Toggle theme
      </Button>
      {variants.map((v) => (
        <Labeled key={v} variant={v} label={v} />
      ))}
    </main>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(<App />);
