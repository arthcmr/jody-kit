import { StrictMode } from 'react';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { HandlesOverlay } from './HandlesOverlay';
import { HandlesRuntimeProvider } from './context';
import { createFakeRuntime } from './testing/fakeRuntime';

const items = [{ id: 'a', type: 'card', x: 0, y: 0, w: 200, h: 140, data: {} }];

describe('<HandlesOverlay />', () => {
  it('renders nothing but its host without a runtime', () => {
    const { container } = render(<HandlesOverlay />);
    expect(container.querySelector('[data-jk="handles-host"]')).not.toBeNull();
    expect(container.querySelector('[data-jk="handles"]')).toBeNull();
  });
  it('mounts the overlay from the runtime prop and disposes it on unmount', () => {
    const rt = createFakeRuntime({ items, state: { selection: ['a'] } });
    const { container, unmount } = render(
      <div data-jk="board">
        <HandlesOverlay runtime={rt} reducedMotion />
      </div>,
    );
    expect(container.querySelector('[data-jk="handles"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-jk-part="ring"]').length).toBe(1);
    expect(rt.overlays).toBe(1);
    unmount();
    expect(rt.overlays).toBe(0);
  });
  it('survives StrictMode: one layer, one registration, ring and cursor variables in place', () => {
    const rt = createFakeRuntime({
      items,
      state: { selection: ['a'], hover: { kind: 'item', id: 'a', zone: 'e' }, phase: 'hover' },
    });
    const { container, unmount } = render(
      <StrictMode>
        <div data-jk="board">
          <HandlesOverlay runtime={rt} reducedMotion />
        </div>
      </StrictMode>,
    );
    const root = container.querySelector<HTMLElement>('[data-jk="board"]')!;
    expect(container.querySelectorAll('[data-jk="handles"]').length).toBe(1);
    expect(container.querySelectorAll('[data-jk="handles-under"]').length).toBe(1);
    expect(container.querySelectorAll('style[data-jk-part="css"]').length).toBe(1);
    expect(container.querySelectorAll('[data-jk-part="ring"]').length).toBe(1);
    expect(rt.overlays).toBe(1);
    expect(root.style.getPropertyValue('--jk-c-ew')).toMatch(/^url\(/);
    unmount();
    expect(rt.overlays).toBe(0);
  });
  it('clips its layer round docked windows (D-103) and draws no corner arcs on them (D-99)', () => {
    const rt = createFakeRuntime({
      items: [
        ...items,
        {
          id: 'k',
          type: 'card',
          x: 12,
          y: 12,
          w: 360,
          h: 400,
          data: {},
          dock: { side: 'left', col: 0, row: 0, w: 360 },
        },
      ],
      state: { hover: { kind: 'dock', id: 'k', zone: 'body' }, phase: 'hover' },
    });
    const { container } = render(
      <div data-jk="board">
        <HandlesOverlay runtime={rt} reducedMotion />
      </div>,
    );
    const svg = container.querySelector<SVGSVGElement>('[data-jk-part="svg"]')!;
    expect(svg.style.getPropertyValue('clip-path')).toMatch(/^path\(evenodd/);
    expect(svg.hasAttribute('data-raised')).toBe(false);
    expect(container.querySelector('[data-jk-part="corners"]')!.getAttribute('d') ?? '').toBe('');
  });
  it('finds the runtime from HandlesRuntimeProvider', () => {
    const rt = createFakeRuntime({ items, state: { selection: ['a'] } });
    const { container } = render(
      <HandlesRuntimeProvider runtime={rt}>
        <div data-jk="board">
          <HandlesOverlay reducedMotion />
        </div>
      </HandlesRuntimeProvider>,
    );
    expect(container.querySelectorAll('[data-jk-part="ring"]').length).toBe(1);
  });
  it('remounts when the runtime changes', () => {
    const a = createFakeRuntime({ items });
    const b = createFakeRuntime({ items });
    const { rerender } = render(<HandlesOverlay runtime={a} />);
    expect(a.overlays).toBe(1);
    rerender(<HandlesOverlay runtime={b} />);
    expect(a.overlays).toBe(0);
    expect(b.overlays).toBe(1);
  });
});
