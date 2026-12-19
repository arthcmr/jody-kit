import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '../core/types';
import { createMemoryStore } from '../react/memoryStore';
import { FullBoard } from './FullBoard';
import { allWidgets, createAllWidgets } from './widgets';
import { fullBoardTypes } from './FullBoard';

const NOW = Date.UTC(2026, 0, 15, 17, 41);

/** An item of this type from its declaration's own `create`, with an id of its own. */
function itemOf(type: string): Item {
  const def = allWidgets.find((w) => w.type === type)!;
  const made = (def.create?.({ x: 40, y: 40 }) ?? {}) as Partial<Item>;
  return { id: `t-${type}`, type, x: 40, y: 40, w: 320, h: 240, data: {}, ...made } as Item;
}

const mount = (items: Item[], props: Partial<Parameters<typeof FullBoard>[0]> = {}) =>
  render(
    <FullBoard
      store={createMemoryStore(items)}
      now={() => NOW}
      timeZone="UTC"
      defaultCamera={{ x: 0, y: 0, z: 1 }}
      style={{ width: 1200, height: 800 }}
      {...props}
    />,
  );

// types that need other items to mean anything: they have no card of their own
const NEEDS_OTHERS = new Set(['edge', 'link']);

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => errors.mockRestore());

describe('FullBoard registry', () => {
  it('registers the timer and music cards, and every type once', () => {
    const types = fullBoardTypes();
    expect(types).toEqual(expect.arrayContaining(['timer', 'music']));
    expect(new Set(types).size).toBe(types.length);
    expect(createAllWidgets().map((w) => w.type)).toEqual(types);
  });

  it.each(allWidgets.map((w) => w.type).filter((t) => !NEEDS_OTHERS.has(t)))(
    'draws a %s item without console errors',
    (type) => {
      const { container } = mount([itemOf(type)]);
      expect(container.querySelector(`[data-jk="board-item"][data-id="t-${type}"]`)).not.toBeNull();
      expect(errors).not.toHaveBeenCalled();
    },
  );

  it('draws the timer and music cards with their titles and the way back', () => {
    const { container } = mount([itemOf('timer'), { ...itemOf('music'), x: 440 }]);
    expect(container.querySelector('[data-id="t-timer"]')).toHaveTextContent('Timer');
    expect(container.querySelector('[data-id="t-music"]')).toHaveTextContent('Music');
    expect(
      container.querySelectorAll('button[aria-label="Back to the top bar"], button[title="Back to the top bar"]')
        .length,
    ).toBe(2);
  });
});

describe('FullBoard mini map', () => {
  it('is off by default', () => {
    const { container } = mount([itemOf('sticky')]);
    expect(container.querySelector('[data-jk="minimap"]')).toBeNull();
  });
  it('shows when asked, with `true` or with its props', () => {
    const a = mount([itemOf('sticky')], { minimap: true });
    expect(a.container.querySelector('[data-jk="minimap"]')).not.toBeNull();
    a.unmount();
    const b = mount([itemOf('sticky')], { minimap: { autoHide: false } });
    expect(b.container.querySelector('[data-jk="minimap"]')).not.toBeNull();
  });
  it('stays off for `false`, and the other pieces keep their on-by-default rule', () => {
    const { container } = mount([itemOf('sticky')], { minimap: false });
    expect(container.querySelector('[data-jk="minimap"]')).toBeNull();
    expect(container.querySelector('[data-jk="zoom-controls"]')).not.toBeNull();
  });
});

// ------------------------------------------------------------------ part 2 of the sync: wiring in the full board
import { act, fireEvent, waitFor } from '@testing-library/react';
import type { BoardRuntime } from '../react/runtime';
import { archivedPlayer, calendarNotes } from './widgets';

const at = (id: string, type: string, x: number, y: number, extra: Partial<Item> = {}): Item =>
  ({ id, type, x, y, w: 200, h: 140, data: {}, ...extra }) as Item;

function mountRt(items: Item[], props: Partial<Parameters<typeof FullBoard>[0]> = {}) {
  let rt: BoardRuntime | null = null;
  const store = createMemoryStore(items);
  const u = render(
    <FullBoard
      store={store}
      now={() => NOW}
      timeZone="UTC"
      defaultCamera={{ x: 0, y: 0, z: 1 }}
      style={{ width: 1200, height: 800 }}
      onReady={(r) => (rt = r)}
      {...props}
    />,
  );
  return { ...u, store, rt: () => rt! };
}

describe('calendar notes (D-118)', () => {
  it('calendarNotes: every item whose calendar reference points at the calendar, on the board or not', () => {
    const list = [
      at('a', 'sticky', 0, 0, { data: { cal: { id: 'c', date: '2026-01-05' } } }),
      at('b', 'sticky', 0, 0, { hidden: true, data: { cal: { id: 'c', date: '2026-03-02' } } }),
      at('x', 'sticky', 0, 0, { data: { cal: { id: 'other', date: '2026-03-02' } } }),
      at('y', 'sticky', 0, 0),
    ];
    expect(calendarNotes(list, 'c').map((o) => o.id)).toEqual(['a', 'b']);
  });
  it('the Year view counts the notes waiting off the board', () => {
    const cal = {
      ...itemOf('calendar'),
      id: 'c',
      data: { ...itemOf('calendar').data, view: 'year', anchor: '2026-01-15' },
    };
    const note = at('n', 'sticky', 5000, 5000, {
      hidden: true,
      data: { text: 'n', cal: { id: 'c', date: '2026-03-02' } },
    });
    const { container } = mountRt([cal as Item, note]);
    const march = container.querySelector('[data-jk-part="month-card"][data-ym="2026-03"]');
    expect(march?.querySelector('[data-jk-part="month-count"]')?.textContent).toBe('1');
  });
});

describe('players in the Archive (D-122)', () => {
  it('archivedPlayer reads the archive mark', () => {
    expect(archivedPlayer(at('p', 'player', 0, 0, { data: { archived: true } }))).toBe(true);
    expect(archivedPlayer(at('p', 'player', 0, 0))).toBe(false);
  });
});

describe('media double-click (D-109)', () => {
  it('opens the viewer and claims the event, so the board does not centre the card', async () => {
    const img = at('m', 'media', 900, 600, {
      w: 240,
      h: 180,
      data: { kind: 'image', name: 'Sketch', src: 'https://example.org/a.png' },
    });
    const { container, rt } = mountRt([img]);
    const card = container.querySelector('[data-jk="media-card"]') as HTMLElement;
    const before = rt().camera.get();
    fireEvent.doubleClick(card);
    await waitFor(() => expect(document.querySelector('[data-jk="lightbox"]')).not.toBeNull());
    await new Promise((r) => setTimeout(r, 20));
    expect(rt().camera.get()).toEqual(before);
  });
});

describe('section bar and container view', () => {
  it('shows the SectionBar above the one selected section, anchored at its top middle', async () => {
    const sec = at('s', 'area', 100, 200, { w: 600, h: 400, data: { title: 'Plan', stroke: 'grey' } });
    const { rt } = mountRt([sec]);
    act(() => rt().select(['s']));
    const bar = (await waitFor(() => {
      const b = document.querySelector('[data-jk="section-bar"]') as HTMLElement | null;
      expect(b).not.toBeNull();
      return b!;
    })) as HTMLElement;
    expect(bar.style.position === 'fixed' || bar.className.includes('fixed')).toBe(true);
    // the sticky bar's generic sibling is not drawn for a section
    expect(document.querySelector('[data-jk="selection-bar"]')).toBeNull();
    act(() => rt().select([]));
    expect(document.querySelector('[data-jk="section-bar"]')).toBeNull();
  });
  it('the SectionBar writes a lock change to the section', async () => {
    const sec = at('s', 'area', 100, 200, { w: 600, h: 400, data: { title: 'Plan', stroke: 'grey' } });
    const { rt, store } = mountRt([sec]);
    act(() => rt().select(['s']));
    const lock = await waitFor(() => {
      const b = [...document.querySelectorAll('[data-jk="section-bar"] button')].find((x) =>
        /^Lock/.test(x.getAttribute('aria-label') ?? x.textContent ?? ''),
      );
      expect(b).not.toBeNull();
      return b as HTMLElement;
    });
    fireEvent.click(lock);
    expect(store.getItem('s')!.locked).toBe(true);
  });
});
