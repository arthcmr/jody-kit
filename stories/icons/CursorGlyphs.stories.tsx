import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { CURSOR_GLYPH_NAMES, CursorGlyph } from 'jody-kit/icons';

function Glyphs({ scale }: { scale: number }) {
  return (
    <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2 p-4 text-ink">
      {CURSOR_GLYPH_NAMES.map((n) => (
        <li
          key={n}
          data-glyph={n}
          className="flex flex-col items-center gap-2 rounded-xl border border-line bg-[color:var(--canvas)] p-3"
        >
          <span className="grid h-16 place-items-center">
            <CursorGlyph name={n} scale={scale} />
          </span>
          <span className="text-[11px] text-ink-2">{n}</span>
        </li>
      ))}
    </ul>
  );
}

const meta = {
  title: 'Icons/Cursor glyphs',
  component: Glyphs,
  args: { scale: 2 },
  argTypes: { scale: { control: { type: 'range', min: 1, max: 4, step: 0.5 } } },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Glyphs>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Jody's cursor glyphs (18: the four rotate cursors are gone, nothing rotates), from the Figma export. Black paths follow `ink`, white paths `paper`. */
export const All: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('li svg')).toHaveLength(CURSOR_GLYPH_NAMES.length);
    await expect(CURSOR_GLYPH_NAMES).toHaveLength(18);
  },
};
