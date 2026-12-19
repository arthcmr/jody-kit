import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef, StrictMode, useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Item, Txn } from '../core/types';
import { applyOpsWithInverse } from '../core/model';
import { Board, createMemoryStore, defineWidget, card, type BoardRuntime, type WidgetRenderProps } from './index';
import { DEFAULT_KEYMAP, matchKey, withHint } from './keymap';

beforeAll(() => {
  // jsdom: pointer events as mouse events with an id and a type
  if (typeof window.PointerEvent === 'undefined') {
    class PE extends MouseEvent {
      pointerId: number;
      pointerType: string;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
        this.pointerType = init.pointerType ?? 'mouse';
      }
    }
    (window as unknown as { PointerEvent: unknown }).PointerEvent = PE;
  }
});

const renders: Record<string, number> = {};
function Note({ item }: WidgetRenderProps) {
  renders[item.id] = (renders[item.id] ?? 0) + 1;
  return <div data-testid={`note-${item.id}`}>{String(item.data.text ?? '')}</div>;
}
function Broken(): never {
  throw new Error('boom');
}
const note = defineWidget({ type: 'note', title: 'Note', render: Note, caps: card({ min: { w: 80, h: 60 } }) });
const broken = defineWidget({ type: 'broken', title: 'Broken', render: Broken, caps: card({ min: { w: 80, h: 60 } }) });
function WithButton({ item }: WidgetRenderProps) {
  return (
    <div data-testid={`wb-${item.id}`}>
      <button type="button" data-nodrag data-testid={`btn-${item.id}`}>
        Go
      </button>
    </div>
  );
}
const withButton = defineWidget({
  type: 'withbutton',
  title: 'With button',
  render: WithButton,
  caps: card({ min: { w: 80, h: 60 } }),
});
const widgets = [note, broken, withButton];

const mk = (id: string, x: number, y: number, extra: Partial<Item> = {}): Item => ({
  id,
  type: 'note',
  x,
  y,
  w: 200,
  h: 120,
  data: { text: id },
  ...extra,
});

// camera {0,0,1}: screen px equal world units
const CAM = { x: 0, y: 0, z: 1 };
const ptr = (
  el: Element,
  type: 'pointerDown' | 'pointerMove' | 'pointerUp',
  x: number,
  y: number,
  extra: Record<string, unknown> = {},
) =>
  fireEvent[type](el, {
    clientX: x,
    clientY: y,
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    buttons: type === 'pointerUp' ? 0 : 1,
    ...extra,
  });

function setup(items: Item[], props: Partial<React.ComponentProps<typeof Board>> = {}) {
  const store = createMemoryStore(items);
  const ref = createRef<BoardRuntime>();
  const utils = render(
    <Board ref={ref} store={store} widgets={widgets} defaultCamera={CAM} aria-label="Test board" {...props} />,
  );
  const root = utils.container.querySelector('[data-jk="board"]') as HTMLElement;
  return { store, ref, root, ...utils };
}
const itemEl = (root: Element, id: string) =>
  root.querySelector(`[data-jk="board-item"][data-id="${id}"]`) as HTMLElement;

describe('<Board>', () => {
  it('renders items with the DOM contract and accessible names', () => {
    const { root } = setup([mk('a', 0, 0), mk('b', 300, 0)]);
    expect(root.getAttribute('role')).toBe('application');
    expect(root.getAttribute('aria-label')).toBe('Test board');
    const a = itemEl(root, 'a');
    expect(a.dataset.type).toBe('note');
    expect(a.style.transform).toMatch(/^translate\(0px(, 0px)?\)$/);
    expect(a.style.width).toBe('200px');
    expect(a.querySelector('[data-jk-part="body"]')).not.toBeNull();
    expect(a.getAttribute('aria-label')).toContain('Note');
    expect(screen.getByTestId('note-b')).toHaveTextContent('b');
  });

  it('re-renders only the item that changed', () => {
    const { store } = setup([mk('r1', 0, 0), mk('r2', 300, 0)]);
    const before = { ...renders };
    act(() =>
      store.apply({
        ops: [{ op: 'patch', id: 'r1', set: {}, data: { text: 'changed' } }],
        label: 'Edit',
        undo: 'step',
        source: 'user',
      }),
    );
    expect(renders.r1).toBe((before.r1 ?? 0) + 1);
    expect(renders.r2).toBe(before.r2);
  });

  it('selects on click and moves with one undoable transaction', () => {
    const { store, ref, root } = setup([mk('m', 100, 100)]);
    ptr(root, 'pointerDown', 150, 150);
    ptr(root, 'pointerUp', 150, 150);
    expect(ref.current!.getState().selection).toEqual(['m']);
    expect(itemEl(root, 'm').hasAttribute('data-selected')).toBe(true);

    ptr(root, 'pointerDown', 150, 150);
    ptr(root, 'pointerMove', 170, 160);
    ptr(root, 'pointerMove', 250, 230);
    ptr(root, 'pointerUp', 250, 230);
    const moved = store.getItem('m')!;
    expect(moved.x).not.toBe(100);
    expect(moved.y).not.toBe(100);
    act(() => ref.current!.undo());
    expect(store.getItem('m')!.x).toBe(100);
    expect(store.getItem('m')!.y).toBe(100);
  });

  it('moves the card with the pointer during a drag, also under StrictMode', () => {
    // regression: StrictMode re-runs effects after mount; the item's element must still be registered so the
    // gesture preview is painted while dragging (not only committed on release)
    const store = createMemoryStore([mk('m', 100, 100)]);
    const utils = render(
      <StrictMode>
        <Board store={store} widgets={widgets} defaultCamera={CAM} aria-label="Strict board" />
      </StrictMode>,
    );
    const root = utils.container.querySelector('[data-jk="board"]') as HTMLElement;
    const before = itemEl(root, 'm').style.transform;
    ptr(root, 'pointerDown', 150, 150);
    ptr(root, 'pointerMove', 170, 160);
    ptr(root, 'pointerMove', 250, 230);
    expect(itemEl(root, 'm').style.transform).not.toBe(before);
    expect(store.getItem('m')!.x).toBe(100); // not committed until release
    ptr(root, 'pointerUp', 250, 230);
    expect(store.getItem('m')!.x).not.toBe(100);
  });

  it('marquee selects the cards it touches', () => {
    const { ref, root } = setup([mk('p', 100, 100), mk('q', 400, 100), mk('far', 100, 600)]);
    ptr(root, 'pointerDown', 20, 20);
    ptr(root, 'pointerMove', 40, 40);
    ptr(root, 'pointerMove', 520, 260);
    ptr(root, 'pointerUp', 520, 260);
    expect([...ref.current!.getState().selection].sort()).toEqual(['p', 'q']);
  });

  it('keeps the minimum size when resized past it', () => {
    const { store, root } = setup([mk('s', 100, 100)]);
    ptr(root, 'pointerDown', 150, 150);
    ptr(root, 'pointerUp', 150, 150);
    // east edge at x=300
    ptr(root, 'pointerDown', 302, 160);
    ptr(root, 'pointerMove', 290, 160);
    ptr(root, 'pointerMove', 0, 160);
    ptr(root, 'pointerUp', 0, 160);
    expect(store.getItem('s')!.w).toBe(80);
  });

  it('nudges the selection with the arrow keys', () => {
    const { store, ref, root } = setup([mk('k', 100, 100)]);
    act(() => ref.current!.select(['k']));
    fireEvent.keyDown(root, { key: 'ArrowRight', code: 'ArrowRight' });
    expect(store.getItem('k')!.x).toBe(108);
    fireEvent.keyDown(root, { key: 'ArrowDown', code: 'ArrowDown', shiftKey: true });
    expect(store.getItem('k')!.y).toBe(180);
  });

  it('never acts on keys typed in a field', () => {
    const { store, ref, root } = setup([mk('t', 100, 100)]);
    act(() => ref.current!.select(['t']));
    const input = document.createElement('input');
    root.appendChild(input);
    fireEvent.keyDown(input, { key: 'Backspace', code: 'Backspace' });
    expect(store.getItem('t')).toBeDefined();
    fireEvent.keyDown(root, { key: 'Backspace', code: 'Backspace' });
    expect(store.getItem('t')).toBeUndefined();
  });

  it('does not capture the pointer for a press on a button in a card, so the button gets its click', () => {
    const { root } = setup([mk('wb', 100, 100, { type: 'withbutton' }), mk('plain', 400, 100)]);
    const capture = vi.fn();
    root.setPointerCapture = capture;
    ptr(screen.getByTestId('btn-wb'), 'pointerDown', 150, 150);
    ptr(root, 'pointerUp', 150, 150);
    expect(capture).not.toHaveBeenCalled();
    // a press on the card itself still captures it
    ptr(itemEl(root, 'plain'), 'pointerDown', 450, 150);
    ptr(root, 'pointerUp', 450, 150);
    expect(capture).toHaveBeenCalledTimes(1);
  });

  it('keeps a crashing widget on its own card', () => {
    const onItemError = vi.fn();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { root } = setup([mk('ok', 0, 0), { ...mk('bad', 300, 0), type: 'broken' }], { callbacks: { onItemError } });
    spy.mockRestore();
    expect(itemEl(root, 'bad').querySelector('[data-jk="item-error"]')).not.toBeNull();
    expect(onItemError).toHaveBeenCalledWith('bad', expect.any(Error));
    expect(screen.getByTestId('note-ok')).toBeInTheDocument();
  });

  it('read only: a drag pans instead of moving', () => {
    const { store, root } = setup([mk('ro', 100, 100)], { readOnly: true });
    expect(root.hasAttribute('data-view-only')).toBe(true);
    ptr(root, 'pointerDown', 150, 150);
    ptr(root, 'pointerMove', 200, 200);
    ptr(root, 'pointerUp', 200, 200);
    expect(store.getItem('ro')!.x).toBe(100);
  });

  it('two boards on one page keep their own state', () => {
    const s1 = createMemoryStore([mk('x', 0, 0)]);
    const s2 = createMemoryStore([mk('x', 0, 0)]);
    const r1 = createRef<BoardRuntime>();
    const r2 = createRef<BoardRuntime>();
    render(
      <>
        <Board ref={r1} store={s1} widgets={widgets} />
        <Board ref={r2} store={s2} widgets={widgets} />
      </>,
    );
    act(() => r1.current!.select(['x']));
    expect(r1.current!.getState().selection).toEqual(['x']);
    expect(r2.current!.getState().selection).toEqual([]);
    act(() => r1.current!.nudge(['x'], 10, 0));
    expect(s1.getItem('x')!.x).toBe(10);
    expect(s2.getItem('x')!.x).toBe(0);
  });

  it('controlled mode hands transactions to onChange', () => {
    const seen: Txn[] = [];
    function Host() {
      const [items, setItems] = useState<Item[]>([mk('c', 0, 0)]);
      return (
        <Board
          items={items}
          widgets={widgets}
          defaultCamera={CAM}
          onReady={(rt) => rt.select(['c'])}
          onChange={(txn) => {
            seen.push(txn);
            setItems((cur) => {
              const s = applyOpsWithInverse(
                { items: Object.fromEntries(cur.map((i) => [i.id, i])), order: cur.map((i) => i.id) },
                txn.ops,
              ).state;
              return s.order.map((id) => s.items[id]!);
            });
          }}
        />
      );
    }
    const { container } = render(<Host />);
    const root = container.querySelector('[data-jk="board"]') as HTMLElement;
    fireEvent.keyDown(root, { key: 'ArrowRight', code: 'ArrowRight' });
    expect(seen).toHaveLength(1);
    expect(seen[0]!.label).toBe('Nudge');
    expect(itemEl(root, 'c').style.transform).toMatch(/^translate\(8px(, 0px)?\)$/);
  });

  it('gives children the board hooks', async () => {
    const { useSelection } = await import('./context');
    function Count() {
      return <output data-testid="count">{useSelection().length}</output>;
    }
    const store = createMemoryStore([mk('h', 0, 0)]);
    const ref = createRef<BoardRuntime>();
    render(
      <Board ref={ref} store={store} widgets={widgets}>
        <Count />
      </Board>,
    );
    expect(screen.getByTestId('count')).toHaveTextContent('0');
    act(() => ref.current!.select(['h']));
    expect(screen.getByTestId('count')).toHaveTextContent('1');
  });
});

describe('keymap', () => {
  it('binds E to fold and C to center, and the fold menu entry shows E with one space in tooltips', () => {
    expect(matchKey({ key: 'e', code: 'KeyE' }, DEFAULT_KEYMAP)?.action).toBe('fold');
    expect(matchKey({ key: 'c', code: 'KeyC' }, DEFAULT_KEYMAP)?.action).toBe('center');
    expect(withHint('Fold', 'E')).toBe('Fold E');
    expect(withHint('Fold')).toBe('Fold');
    const { ref } = setup([mk('a', 0, 0)], { defaultCamera: CAM });
    const fold = ref.current!.menuFor(['a']).find((e) => e.id === 'fold');
    expect(fold?.shortcut).toBe('E');
  });

  it('matches the default bindings', () => {
    expect(
      matchKey(
        { key: 'z', code: 'KeyZ', metaKey: true, ctrlKey: false, shiftKey: false, altKey: false },
        DEFAULT_KEYMAP,
      )?.action,
    ).toBe('undo');
    expect(
      matchKey({ key: 'Z', code: 'KeyZ', metaKey: true, ctrlKey: false, shiftKey: true, altKey: false }, DEFAULT_KEYMAP)
        ?.action,
    ).toBe('redo');
    expect(
      matchKey(
        { key: 'ArrowLeft', code: 'ArrowLeft', metaKey: false, ctrlKey: false, shiftKey: true, altKey: false },
        DEFAULT_KEYMAP,
      )?.action,
    ).toBe('nudgeLeftFar');
  });
});

describe('dock actions (C2, D-94, D-97)', () => {
  const mount = (items: Item[]) => {
    const store = createMemoryStore(items);
    const ref = createRef<BoardRuntime>();
    render(<Board ref={ref} store={store} widgets={widgets} defaultCamera={CAM} />);
    return { store, rt: () => ref.current! };
  };
  it('Dock left / right write the width through dockWidthFor (a card at its own width, clamped)', () => {
    const { store, rt } = mount([mk('a', 0, 0, { w: 900 }), mk('b', 0, 300, { w: 100 })]);
    act(() => rt().dock('a', 'left'));
    act(() => rt().dock('b', 'left'));
    expect(store.getItem('a')!.dock).toMatchObject({ side: 'left', col: 0, row: 0, w: 480 });
    expect(store.getItem('b')!.dock).toMatchObject({ side: 'left', col: 0, row: 1, w: 280 });
  });
  it('makes no third column: once two columns are docked a side without one takes nothing', () => {
    const { store, rt } = mount([
      mk('d1', 0, 0, { dock: { side: 'left', col: 0, row: 0, w: 300 } }),
      mk('d2', 0, 0, { dock: { side: 'left', col: 1, row: 0, w: 300 } }),
      mk('a', 0, 0),
    ]);
    act(() => rt().dock('a', 'right'));
    expect(store.getItem('a')!.dock).toBeUndefined();
    act(() => rt().dock('a', 'left'));
    expect(store.getItem('a')!.dock).toMatchObject({ side: 'left', col: 0, row: 1 });
  });
  it('undock lands at the nearest free spot to the point it is given, never on a card', () => {
    const { store, rt } = mount([
      mk('c', 400, 300, { w: 200, h: 200 }),
      mk('d', 0, 0, { w: 200, h: 200, dock: { side: 'right', col: 0, row: 0, w: 300 } }),
    ]);
    act(() => rt().undock('d', { x: 500, y: 400 }));
    const d = store.getItem('d')!;
    expect(d.dock).toBeUndefined();
    expect(d.x + d.w <= 400 || d.x >= 600 || d.y + d.h <= 300 || d.y >= 500).toBe(true);
  });
});
