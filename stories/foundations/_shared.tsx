// Helpers for the Foundations stories: a live read of CSS variables that follows the theme toolbar, and small layout pieces.
import { useEffect, useState, type ReactNode } from 'react';

/** Re-renders when <html> changes data-theme, data-accent or data-canvas, so computed values stay current. */
export function useThemeTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const obs = new MutationObserver(() => setTick((t) => t + 1));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent', 'data-canvas', 'style'] });
    return () => obs.disconnect();
  }, []);
  return tick;
}

/** The computed value of a custom property on <html>, trimmed. Empty until mounted. */
export function useCssVar(name: string): string {
  const tick = useThemeTick();
  const [value, setValue] = useState('');
  useEffect(() => {
    setValue(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
  }, [name, tick]);
  return value;
}

/** A titled group of a story page. */
export function Section({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="m-0 text-[17px] font-semibold text-ink">{title}</h2>
      {note ? <p className="mb-0 mt-1 max-w-[720px] text-[13px] leading-snug text-mute">{note}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Page frame: canvas background comes from the preview, this adds padding and a max width. */
export function Page({ children }: { children: ReactNode }) {
  return <div className="max-w-[1100px] p-2 font-sans text-ink">{children}</div>;
}
