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
