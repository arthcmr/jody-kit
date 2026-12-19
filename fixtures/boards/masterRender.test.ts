import { createElement } from 'react';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStore } from 'jody-kit/board';
import { FullBoard } from 'jody-kit/board/full';
import { FIXED_NOW } from '../clock';
import { masterBoard, registeredTypes } from './master';

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => errors.mockRestore());

describe('master board in the FullBoard', () => {
  it('draws every registered type without console errors, the mini map off and the docked cards in the dock', () => {
    const board = masterBoard();
    // a camera far enough out that every card is on screen
    const { container } = render(
      createElement(FullBoard, {
        store: createMemoryStore(board.items),
        now: () => FIXED_NOW,
        timeZone: 'UTC',
        defaultCamera: { x: 0, y: 0, z: 0.05 },
        dock: { mode: 'sidebars' },
        style: { width: 1400, height: 900 },
      }),
    );
    const drawn = new Set(
      [...container.querySelectorAll('[data-jk="board-item"], [data-jk="docked"]')].map(
        (el) => board.items.find((i) => i.id === el.getAttribute('data-id'))?.type,
      ),
    );
    // the docked doc and table draw in the sidebars, not on the canvas
    expect(container.querySelector('[data-jk="docked"][data-id="dock-doc"]')).not.toBeNull();
    expect(container.querySelector('[data-jk="docked"][data-id="dock-table"]')).not.toBeNull();
    expect(registeredTypes().filter((t) => !drawn.has(t))).toEqual([]);
    expect(container.querySelector('[data-jk="minimap"]')).toBeNull();
    expect(errors).not.toHaveBeenCalled();
  });
});
