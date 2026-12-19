import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

// The board root's cursor rules (src/styles/board.css, D-96, D-108). The session sets the attributes; here they are set by hand
// on a bare root so the rules can be seen and tested without a running board.
const meta: Meta = { title: 'Board/Cursor rules', parameters: { layout: 'padded' } };
export default meta;
type Story = StoryObj;

function Root({ label, ...attrs }: { label: string } & Record<`data-${string}`, string>) {
  return (
    <div
      data-jk="board"
      data-testid={label}
      {...attrs}
      className="relative mb-3 grid h-24 w-72 place-items-center rounded-xl border border-[var(--pline)] bg-[var(--canvas)] text-[12px] text-ink-2"
    >
      {label}
    </div>
  );
}

const cursorOf = (el: Element) => getComputedStyle(el).cursor;

/** Over the empty inside of a zone where a drag selects (`data-cursor="select"`) the board shows the select cursor. */
export const SelectCursor: Story = {
  render: () => (
    <>
      <Root label="select" data-cursor="select" />
      <Root label="select while panning" data-cursor="select" data-panning="" />
    </>
  ),
  play: async ({ canvasElement }) => {
    await expect(cursorOf(canvasElement.querySelector('[data-testid="select"]')!)).toContain('url(');
    await expect(cursorOf(canvasElement.querySelector('[data-testid="select while panning"]')!)).toBe('grabbing');
  },
};

/** "Click and drag: Pan" (`data-drag-mode="pan"`): the empty board keeps the arrow; the closed hand shows only while panning. */
export const PanModeKeepsArrow: Story = {
  render: () => (
    <>
      <Root label="pan mode, idle" data-drag-mode="pan" />
      <Root label="pan mode, panning" data-drag-mode="pan" data-panning="" />
    </>
  ),
  play: async ({ canvasElement }) => {
    // no rule sets a hand on the idle board: the computed cursor is the arrow ('auto' over a non-text area)
    await expect(['auto', 'default']).toContain(
      cursorOf(canvasElement.querySelector('[data-testid="pan mode, idle"]')!),
    );
    await expect(cursorOf(canvasElement.querySelector('[data-testid="pan mode, panning"]')!)).toBe('grabbing');
  },
};
