import { createRef } from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AgentCursor, type AgentCursorHandle, type AgentRuntimeLike } from './AgentCursor';

// a manual frame clock so the loop is deterministic
let frames: Array<(t: number) => void> = [];
let clock = 0;
const flush = (ms: number, step = 16) => {
  for (let t = 0; t < ms; t += step) {
    clock += step;
    const batch = frames;
    frames = [];
    act(() => batch.forEach((f) => f(clock)));
  }
};

beforeEach(() => {
  vi.useFakeTimers();
  frames = [];
  clock = 1000;
  vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => frames.push(f));
  vi.stubGlobal('cancelAnimationFrame', () => {
    frames = [];
  });
  document.documentElement.removeAttribute('data-reduced-motion');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const xy = () => {
  const m = /translate3d\((-?[\d.]+)px, (-?[\d.]+)px/.exec(root().style.transform);
  return m ? { x: Number(m[1]), y: Number(m[2]) } : null;
};
const root = () => document.querySelector('[data-jk="agent-cursor"]') as HTMLElement;

describe('AgentCursor', () => {
  it('renders the arrow with the default name and no pill', () => {
    render(<AgentCursor />);
    expect(root()).toHaveAttribute('data-name', 'Jody');
    expect(root().querySelector('[data-jk-part="pill"]')).toBeNull();
    expect(root().querySelector('[data-jk-part="arrow"]')).not.toBeNull();
  });

  it('shows the label with the status, named for assistive tech, and hides it on null', () => {
    const ref = createRef<AgentCursorHandle>();
    render(<AgentCursor ref={ref} name="Ada" />);
    act(() => ref.current!.setStatus('Adding notes'));
    expect(screen.getByRole('status', { name: 'Ada' })).toHaveTextContent('Adding notes');
    act(() => ref.current!.setStatus(null));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('an empty status shows the default "Thinking…", and labels.thinking renames it', () => {
    const { rerender } = render(<AgentCursor status="" />);
    expect(screen.getByRole('status')).toHaveTextContent('Thinking…');
    rerender(<AgentCursor status="" labels={{ thinking: 'Pensando…' }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Pensando…');
  });

  it('the label carries the dots mark and the turning rainbow ring and glow', () => {
    render(<AgentCursor status="Reading" />);
    const pill = root().querySelector('[data-jk-part="pill"]')!;
    expect(pill.querySelector('.jk-agent-dots')).not.toBeNull();
    expect(pill.querySelectorAll('.jk-agent-rainbow').length).toBe(2);
    expect(pill.querySelector('.jk-agent-glow .jk-agent-rainbow')).not.toBeNull();
    expect(pill.querySelector('.jk-agent-ring')).not.toBeNull();
  });

  it('the icon prop replaces the dots mark', () => {
    render(<AgentCursor status="Reading" icon={<i data-testid="mine" />} />);
    expect(screen.getByTestId('mine')).toBeInTheDocument();
    expect(root().querySelector('.jk-agent-dots')).toBeNull();
  });

  it('the arrow face is a gradient fed by the arrow tokens, and each cursor gets its own gradient id', () => {
    render(
      <>
        <AgentCursor />
        <AgentCursor />
      </>,
    );
    const faces = document.querySelectorAll('.jk-agent-face');
    expect(faces.length).toBe(2);
    const ids = Array.from(faces).map((f) => /url\(#(.+)\)/.exec(f.getAttribute('fill') ?? '')?.[1]);
    expect(ids[0]).toBeTruthy();
    expect(ids[0]).not.toBe(ids[1]);
    expect(document.getElementById(ids[0]!)?.tagName.toLowerCase()).toBe('lineargradient');
  });

  it('moveTo resolves and the cursor ends on the target; the loop stops when idle', async () => {
    const ref = createRef<AgentCursorHandle>();
    render(<AgentCursor ref={ref} seed={1} initialPosition={{ x: 10, y: 10 }} />);
    expect(xy()).toEqual({ x: 10, y: 10 });
    let done = false;
    const p = ref.current!.moveTo({ x: 200, y: 100 }).then(() => (done = true));
    flush(3000);
    await p;
    expect(done).toBe(true);
    expect(ref.current!.getPosition().x).toBeCloseTo(200, 0);
    expect(ref.current!.getPosition().y).toBeCloseTo(100, 0);
    expect(xy()?.x).toBeCloseTo(200, 1);
    expect(xy()?.y).toBeCloseTo(100, 1);
    flush(200);
    expect(frames.length).toBe(0);
  });

  it('a newer moveTo resolves the older one', async () => {
    const ref = createRef<AgentCursorHandle>();
    render(<AgentCursor ref={ref} seed={2} />);
    let first = false;
    void ref.current!.moveTo({ x: 500, y: 0 }).then(() => (first = true));
    flush(100);
    void ref.current!.moveTo({ x: 0, y: 0 });
    await Promise.resolve();
    expect(first).toBe(true);
  });

  it('the watchdog snaps and resolves when frames never come', async () => {
    const ref = createRef<AgentCursorHandle>();
    render(<AgentCursor ref={ref} seed={3} />);
    let done = false;
    void ref.current!.moveTo({ x: 300, y: 0 }, { duration: 500 }).then(() => (done = true));
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(done).toBe(true);
    expect(ref.current!.getPosition()).toEqual({ x: 300, y: 0 });
  });

  it('reduced motion jumps at once', async () => {
    document.documentElement.dataset.reducedMotion = 'true';
    const ref = createRef<AgentCursorHandle>();
    render(<AgentCursor ref={ref} />);
    await ref.current!.moveTo({ x: 80, y: 40 });
    expect(ref.current!.getPosition()).toEqual({ x: 80, y: 40 });
    expect(frames.length).toBe(0);
  });

  it('click presses the arrow and plays a ripple', async () => {
    const ref = createRef<AgentCursorHandle>();
    render(<AgentCursor ref={ref} />);
    let done = false;
    act(() => {
      void ref.current!.click().then(() => (done = true));
    });
    expect(root()).toHaveAttribute('data-pressed');
    expect(root().querySelectorAll('[data-jk-part="ripple"]').length).toBe(1);
    await act(async () => {
      vi.advanceTimersByTime(160);
    });
    expect(root()).not.toHaveAttribute('data-pressed');
    await act(async () => {
      vi.advanceTimersByTime(700);
    });
    expect(done).toBe(true);
    expect(root().querySelectorAll('[data-jk-part="ripple"]').length).toBe(0);
  });

  it('say shows a tooltip and removes it after the time', async () => {
    const ref = createRef<AgentCursorHandle>();
    render(<AgentCursor ref={ref} />);
    let p!: Promise<void>;
    act(() => {
      p = ref.current!.say('Found it', 1000);
    });
    expect(root().querySelector('[data-jk-part="tooltip"]')).toHaveTextContent('Found it');
    await act(async () => {
      vi.advanceTimersByTime(1000);
      await p;
    });
    expect(root().querySelector('[data-jk-part="tooltip"]')).toBeNull();
  });

  it('show and hide toggle visibility', () => {
    const ref = createRef<AgentCursorHandle>();
    render(<AgentCursor ref={ref} />);
    expect(root()).toHaveAttribute('data-visible');
    act(() => ref.current!.hide());
    expect(root()).not.toHaveAttribute('data-visible');
    act(() => ref.current!.show());
    expect(root()).toHaveAttribute('data-visible');
  });

  it('works inside a board: transform maps world to screen and itemId targets use boxOf', async () => {
    const runtime: AgentRuntimeLike = {
      camera: { worldToScreen: (p) => ({ x: p.x * 2 + 5, y: p.y * 2 + 5 }) },
      boxOf: (id) => (id === 'a' ? { x: 100, y: 50, w: 40, h: 20 } : null),
    };
    const ref = createRef<AgentCursorHandle>();
    render(<AgentCursor ref={ref} runtime={runtime} seed={4} />);
    const p = ref.current!.moveTo({ itemId: 'a' });
    flush(3000);
    await p;
    expect(ref.current!.getPosition().x).toBeCloseTo(120, 0);
    expect(ref.current!.getPosition().y).toBeCloseTo(60, 0);
    expect(xy()).toEqual({ x: 245, y: 125 });
    await expect(ref.current!.moveTo({ itemId: 'nope' })).rejects.toThrow(/unknown item/);
  });

  it('rejects itemId targets without a runtime', async () => {
    const ref = createRef<AgentCursorHandle>();
    render(<AgentCursor ref={ref} />);
    await expect(ref.current!.moveTo({ itemId: 'a' })).rejects.toThrow(/runtime/);
  });

  it('unmount stops the loop and settles pending promises', async () => {
    const ref = createRef<AgentCursorHandle>();
    const { unmount } = render(<AgentCursor ref={ref} seed={5} />);
    let done = false;
    void ref.current!.moveTo({ x: 400, y: 0 }).then(() => (done = true));
    unmount();
    await Promise.resolve();
    expect(done).toBe(true);
    expect(frames.length).toBe(0);
  });

  it('the hit button only exists with onActivate', () => {
    const onActivate = vi.fn();
    const { rerender } = render(<AgentCursor />);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<AgentCursor onActivate={onActivate} />);
    act(() => screen.getByRole('button', { name: 'Jody' }).click());
    expect(onActivate).toHaveBeenCalledOnce();
  });

  it('color sets the cursor color variable and flattens the arrow face', () => {
    render(<AgentCursor color="#0b99ff" />);
    expect(root().style.getPropertyValue('--jk-agent-color')).toBe('#0b99ff');
    expect(root()).toHaveAttribute('data-color');
  });

  it('without a color the arrow keeps its gradient', () => {
    render(<AgentCursor />);
    expect(root()).not.toHaveAttribute('data-color');
  });
});
