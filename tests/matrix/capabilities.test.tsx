// The capability matrix: every type in the complete registry (jody-kit/board/full `allWidgets`) mounts on a FullBoard
// empty and filled without throwing, and the runtime honours what its declaration says: resize axes (the edge zones a
// selected item offers), lock (no move, no resize), fold, dock and link.
import { act, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createMemoryStore, type AnyWidgetDef, type BoardRuntime, type Item } from 'jody-kit/board';
import { FullBoard, allWidgets } from 'jody-kit/board/full';
import { containerItems, mediaItems, noteItems } from 'jody-kit/items';
import { cardWidgets, dataWidgets } from 'jody-kit/widgets';
import { FIXED_NOW } from 'jody-kit/fixtures';

const ORIGIN = { x: 0, y: 0 };

/** An item as the declaration's `create` makes it (the empty state), with a fallback size. */
function emptyOf(def: AnyWidgetDef, id: string, at = ORIGIN): Item {
  const made = (def.create?.(at) ?? {}) as Partial<Item>;
  return {
    ...(made as object),
    id,
    type: def.type,
    x: at.x,
    y: at.y,
    w: made.w ?? 240,
    h: made.h ?? 160,
    born: 0,
    data: { ...(made.data ?? {}) },
  } as Item;
}

/** The unit's seeded sample (the filled state): one item, or a container with its children. */
function filledOf(type: string): Item[] {
  const note = noteItems.find((d) => d.type === type);
  if (note) return note.sample(`m-${type}`, { at: ORIGIN });
  const zone = containerItems.find((d) => d.type === type);
  if (zone) return zone.sample(`m-${type}`, ORIGIN, `f-${type}`);
  const media = mediaItems.find((d) => d.type === type);
  if (media) return [{ ...media.sample(`m-${type}`), x: 0, y: 0, born: 0 }];
  const data = dataWidgets.find((d) => d.type === type);
  if (data) {
    const s = data.sample(`m-${type}`, FIXED_NOW);
    return [{ id: `f-${type}`, type, x: 0, y: 0, w: s.w, h: s.h, born: 0, data: s.data } as Item];
  }
  const cardDef = cardWidgets.find((d) => d.type === type);
  if (cardDef) {
    const e = emptyOf(cardDef, `f-${type}`);
    return [{ ...e, data: cardDef.sample(`m-${type}`, FIXED_NOW) }];
  }
  return [];
}

function mount(items: Item[]) {
  const store = createMemoryStore(items);
  const onItemError = vi.fn();
  let rt: BoardRuntime | null = null;
  const r = render(
    <FullBoard
      store={store}
      now={() => FIXED_NOW}
      timeZone="UTC"
      callbacks={{ onItemError }}
      defaultCamera={{ x: 0, y: 0, z: 1 }}
      style={{ width: 1600, height: 1000 }}
      onReady={(x) => (rt = x)}
    />,
  );
  return { store, onItemError, rt: () => rt!, ...r };
}

const TYPES = allWidgets.map((d) => d.type);

describe('capability matrix', () => {
  it('covers the whole registry', () => {
    expect(TYPES.length).toBeGreaterThanOrEqual(40);
  });

  describe.each(TYPES)('%s', (type) => {
    const def = allWidgets.find((d) => d.type === type)!;

    it('mounts empty and filled without throwing', () => {
      for (const items of [[emptyOf(def, 'e')], filledOf(type)]) {
        if (!items.length) continue;
        const { onItemError, container, unmount } = mount(items);
        expect(onItemError).not.toHaveBeenCalled();
        // the item (or the container) is on the canvas, except connectors, which draw in the edges layer
        if (type !== 'edge')
          expect(container.querySelector(`[data-jk="board-item"][data-id="${items[0]!.id}"]`)).not.toBeNull();
        unmount();
      }
    });

    it('honours its declared capabilities', () => {
      if (type === 'edge') return; // a connector has no box of its own to resize, fold, dock or link
      const a = emptyOf(def, 'a', { x: 100, y: 100 });
      const b = emptyOf(def, 'b', { x: 100 + a.w + 8, y: 100 });
      const { rt, store, unmount } = mount([a, b]);
      const caps = rt().capsOf(store.getItem('a')!);

      // resize axes: a selected item offers its right edge only when it resizes there
      act(() => rt().select(['a']));
      const hit = rt().hitTest({ x: a.x + a.w - 2, y: a.y + a.h / 2 });
      const sides = caps.resize ? (caps.resize.sides ?? 'all') : [];
      const resizesE = sides === 'all' || (Array.isArray(sides) && sides.includes('e'));
      const zone = hit && hit.kind === 'item' && hit.id === 'a' ? hit.zone : null;
      expect(zone === 'e' || zone === 'ne' || zone === 'se').toBe(resizesE);

      // fold
      act(() => rt().toggleFold('a'));
      expect(!!store.getItem('a')!.fold).toBe(!!caps.fold);
      act(() => store.getItem('a')!.fold && rt().undo());

      // link
      act(() => rt().link(['a', 'b']));
      const linked = !!store.getItem('a')!.glue && store.getItem('a')!.glue?.g === store.getItem('b')!.glue?.g;
      expect(linked).toBe(!!caps.link);
      act(() => linked && rt().undo());

      // dock
      act(() => rt().dock('a', 'left'));
      expect(!!store.getItem('a')!.dock).toBe(!!caps.dock);
      act(() => store.getItem('a')!.dock && rt().undo());

      // lock: no move, no resize, no link, whatever the declaration says
      act(() =>
        rt().apply({
          ops: [{ op: 'patch', id: 'a', set: { locked: true } }],
          label: 'Lock',
          undo: 'step',
          source: 'user',
        }),
      );
      const locked = rt().capsOf(store.getItem('a')!);
      expect(locked.move).toBeFalsy();
      expect(locked.resize).toBeFalsy();
      expect(locked.link).toBeFalsy();
      const before = { x: store.getItem('a')!.x, y: store.getItem('a')!.y };
      act(() => rt().nudge(['a'], 40, 0));
      expect({ x: store.getItem('a')!.x, y: store.getItem('a')!.y }).toEqual(before);
      unmount();
    });
  });
});
