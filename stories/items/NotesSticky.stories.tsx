import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ReactNode } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { Sticky, type StickyItem, type StickyData, FONTS } from 'jody-kit/items';
import { STICKY_ORDER, STICKY_COLORS } from 'jody-kit/tokens';
import { stickyTexts } from 'jody-kit/fixtures';
import { mockApi } from '../../src/board/react/mockApi';

const texts = stickyTexts(8);
let n = 0;
const mk = (data: StickyData, extra: Partial<StickyItem> = {}): StickyItem => ({
  id: `st${++n}`,
  type: 'sticky',
  x: 0,
  y: 0,
  w: 160,
  h: 112,
  by: 'you',
  data,
  ...extra,
});

/** One sticky in a board-item-like box of its own size. */
function Cell({ item, label, children }: { item: StickyItem; label?: string; children?: ReactNode }) {
  return (
    <figure className="m-0 flex flex-col gap-2">
      <div data-jk="board-item" className="relative" style={{ width: item.w, height: item.h }}>
        {children ?? <Sticky item={item} api={mockApi(item)} />}
      </div>
      {label && <figcaption className="text-[11px] text-ink-3">{label}</figcaption>}
    </figure>
  );
}

/** A sticky that keeps its own state (edits, done). */
function Live({ initial, editing: startEditing = false }: { initial: StickyItem; editing?: boolean }) {
  const [item, setItem] = useState(initial);
  const [editing, setEditing] = useState(startEditing);
  const [gone, setGone] = useState(false);
  if (gone) return <p className="text-[12px] text-ink-3">Removed (it was empty)</p>;
  return (
    <div className="flex items-start gap-6">
      <div
        data-jk="board-item"
        className="relative"
        style={{ width: item.w, height: item.h }}
        onDoubleClick={() => setEditing(true)}
      >
        <Sticky
          item={item}
          api={mockApi(item, { editing, onChange: setItem, onEditing: setEditing, onRemove: () => setGone(true) })}
        />
      </div>
      <pre data-testid="state" className="m-0 text-[11px] text-ink-3">
        {JSON.stringify(item.data)}
      </pre>
    </div>
  );
}

const meta = {
  title: 'Items/Notes/Sticky',
  parameters: {
    // the app's look keeps the faint author tag (62%) and done text (55%): contrast is checked on the app, not here
    a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } },
    layout: 'padded',
    docs: {
      description: {
        component: "Sticky note content (items/Sticky.jsx). Handles and the step column are the board's.",
      },
    },
  },
  decorators: [
    (S) => (
      <div className="bg-canvas p-8 pt-14">
        <S />
      </div>
    ),
  ],
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Colors: Story = {
  render: () => (
    <div className="flex flex-wrap gap-5">
      {STICKY_ORDER.map((k) => (
        <Cell key={k} item={mk({ text: STICKY_COLORS[k].name, color: k, colorSet: true })} label={k} />
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-start gap-6">
      <Cell item={mk({ text: texts[0] }, { w: 112, h: 112 })} label="Main square 112" />
      <Cell item={mk({ text: texts[1] })} label="Main wide 160 x 112" />
      <Cell
        item={mk({ text: 'Best notes and subnotes' }, { w: 224, h: 157 })}
        label="Sized up (D-95: the box grows, the text keeps its size)"
      />
      <Cell item={mk({ text: texts[2], size: 'small' }, { h: 44 })} label="Small 160 x 44" />
    </div>
  ),
};

export const Empty: Story = {
  render: () => (
    <div className="flex gap-6">
      <Cell item={mk({ text: '' })} label="Empty" />
      <Cell item={mk({ text: '', size: 'small' }, { h: 44 })} label="Empty small" />
    </div>
  ),
};

export const Fonts: Story = {
  render: () => (
    <div className="flex flex-wrap gap-5">
      {FONTS.map((f) => (
        <Cell key={f.v} item={mk({ text: `${f.name}: ${texts[3]}`, font: f.v })} label={f.v} />
      ))}
    </div>
  ),
};

const long =
  'Pricing page needs a clearer headline, a shorter intro and one plan highlighted for teams of five or more';
export const AutoSize: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      {[
        [112, 'Square: 14 / 13 / 12'],
        [160, 'Wide: 15.5 / 14 / 13'],
      ].map(([w, label]) => (
        <div key={w} className="flex gap-5">
          <Cell item={mk({ text: 'Renew passport' }, { w: w as number })} label={`${label}: short`} />
          <Cell item={mk({ text: long.slice(0, 50) }, { w: w as number })} label="medium" />
          <Cell item={mk({ text: long }, { w: w as number })} label="long" />
        </div>
      ))}
    </div>
  ),
};

export const Formats: Story = {
  render: () => (
    <div className="flex flex-wrap gap-5">
      <Cell item={mk({ text: texts[4], bold: true })} label="Bold" />
      <Cell item={mk({ text: texts[4], strike: true })} label="Strike" />
      <Cell item={mk({ text: 'Agenda\n- Intros\n- Budget\n- Next steps', list: true })} label="Bullets" />
      <Cell item={mk({ text: texts[5], align: 'left' })} label="Left" />
      <Cell item={mk({ text: texts[5], align: 'right' })} label="Right" />
      <Cell item={mk({ text: 'Venue shortlist', href: 'example.org/venues' })} label="Link" />
      <Cell item={mk({ text: texts[6], fs: 24 })} label="Size 24" />
    </div>
  ),
};

export const Tags: Story = {
  render: () => (
    <div className="flex flex-wrap gap-5">
      <Cell item={mk({ text: 'Mine' })} label="Yours (D-95: no tag)" />
      <Cell item={mk({ text: 'From Jody' }, { by: 'jody' })} label="Jody (light blue)" />
      <Cell item={mk({ text: 'From a thread', src: 'Slack' })} label="Source" />
      <Cell
        item={mk({ text: 'Shared page note', remote: true, who: { id: 'p9', name: 'Lena Park' } })}
        label="Colleague"
      />
    </div>
  ),
};

/** D-95: the owner's own sticky has no "You" tag; Jody's and a source's keep theirs. */
export const OwnerHasNoTag: Story = {
  render: () => <Cell item={mk({ text: 'Mine' })} label="Yours" />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-jk-part="tag"]')).toBeNull();
    await expect(within(canvasElement).queryByText('You')).toBeNull();
  },
};

export const Done: Story = {
  render: () => (
    <div className="flex gap-5">
      <Cell item={mk({ text: texts[0], faded: true })} label="Done (faded)" />
      <Cell item={mk({ text: texts[0], faded: true, color: 'sky', colorSet: true })} label="Done, light blue" />
    </div>
  ),
};

export const HoverActions: Story = {
  render: () => (
    <div className="flex gap-10 pt-6">
      <Cell item={mk({ text: texts[1] })}>
        <Sticky
          item={mk({ text: texts[1] })}
          api={mockApi(mk({ text: texts[1] }))}
          onAction={() => {}}
          className="[&_.jk-sticky-actions]:pointer-events-auto [&_.jk-sticky-actions]:opacity-100"
        />
      </Cell>
    </div>
  ),
};

export const Editing: Story = {
  render: () => <Live initial={mk({ text: 'Draft' })} editing />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const box = c.getByRole('textbox');
    await userEvent.clear(box);
    await userEvent.type(box, 'Plan the offsite{Enter}');
    await expect(c.getByText('Plan the offsite')).toBeInTheDocument();
    await expect(c.queryByRole('textbox')).toBeNull();
    await expect(c.getByTestId('state').textContent).toContain('"text":"Plan the offsite"');
  },
};

export const MarkDone: Story = {
  render: () => <Live initial={mk({ text: texts[2] })} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    // keyboard focus shows the hover bar (focus-within), like a hover
    c.getByRole('button', { name: 'Mark done', hidden: true }).focus();
    await userEvent.keyboard('{Enter}');
    await expect(canvasElement.querySelector('[data-card="sticky"]')).toHaveAttribute('data-faded');
    c.getByRole('button', { name: 'Undo', hidden: true }).focus();
    await userEvent.keyboard('{Enter}');
    await expect(canvasElement.querySelector('[data-card="sticky"]')).not.toHaveAttribute('data-faded');
  },
};
