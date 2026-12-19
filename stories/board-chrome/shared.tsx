// Shared setup for the board chrome stories: the test cards and sections of the board stories, the real sticky note
// from the notes unit, the media unit's edge type, and a hidden store readout the play tests assert on.
import { useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { Board, useBoardRuntime, type AnyWidgetDef, type BoardRuntime, type Item } from 'jody-kit/board';
import { HandlesOverlay } from 'jody-kit/board/handles';
import { mediaWidgets, noteWidgets } from 'jody-kit/items';
import { cardItem, cardWidget, frameWidget, sectionWidget, storeOf, TOOL_TYPES } from '../board/widgets';

const pick = (list: readonly AnyWidgetDef[], type: string) => list.find((w) => w.type === type)!;

export const WIDGETS: AnyWidgetDef[] = [
  cardWidget,
  sectionWidget,
  frameWidget,
  pick(noteWidgets, 'sticky'),
  pick(noteWidgets, 'text'),
  pick(mediaWidgets, 'edge'),
  pick(mediaWidgets, 'prompt'),
];

export { cardItem, TOOL_TYPES };

export const sticky = (
  id: string,
  x: number,
  y: number,
  text: string,
  color = 'butter',
  extra: Partial<Item> = {},
): Item => ({
  id,
  type: 'sticky',
  x,
  y,
  w: 200,
  h: 200,
  by: 'you',
  data: { text, color, colorSet: true },
  ...extra,
});

export const edge = (id: string, data: Record<string, unknown>): Item => ({
  id,
  type: 'edge',
  x: 0,
  y: 0,
  w: 0,
  h: 0,
  data,
});

/** Store facts the play tests read: `id:locked,color,glue,x,y` per item. */
function Readout() {
  const rt = useBoardRuntime();
  const text = useSyncExternalStore(rt.store.subscribe, () =>
    rt.store
      .getOrder()
      .map((id) => {
        const it = rt.store.getItem(id)!;
        const d = it.data as { color?: string };
        return `${id}:${it.locked ? 'locked' : ''},${d.color ?? ''},${it.glue ? 'glued' : ''},${Math.round(it.x)},${Math.round(it.y)}`;
      })
      .join(' '),
  );
  return (
    <output data-testid="readout" className="sr-only">
      {text}
    </output>
  );
}

/** The fact string of one item from the readout. */
export const factsOf = (canvas: Element, id: string): string[] => {
  const t = canvas.querySelector('[data-testid="readout"]')?.textContent ?? '';
  const row = t.split(' ').find((r) => r.startsWith(`${id}:`));
  return row ? row.slice(id.length + 1).split(',') : [];
};

export function ChromeBoard({
  items,
  children,
  label = 'Board',
  camera = { x: 40, y: 40, z: 1 },
  className = 'h-[560px] w-full bg-[var(--canvas)]',
  overlay = true,
  onReady,
}: {
  items: () => Item[];
  children?: ReactNode;
  label?: string;
  camera?: { x: number; y: number; z: number };
  className?: string;
  overlay?: boolean;
  onReady?: (rt: BoardRuntime) => void;
}) {
  const store = useMemo(() => storeOf(items()), [items]);
  return (
    <Board
      store={store}
      widgets={WIDGETS}
      toolTypes={TOOL_TYPES}
      defaultCamera={camera}
      aria-label={label}
      className={className}
      overlay={overlay ? <HandlesOverlay /> : undefined}
      onReady={onReady}
    >
      {children}
      <Readout />
    </Board>
  );
}

/** Right click at a point (a real contextmenu event on whatever is there). */
export function rightClick(p: { x: number; y: number }) {
  const t = document.elementFromPoint(p.x, p.y) ?? document.body;
  t.dispatchEvent(
    new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, button: 2 }),
  );
}

export const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
