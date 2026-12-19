import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import {
  PortDots,
  Sticker,
  StickerGlyph,
  Stroke,
  Sticky,
  TextItem,
  noteItems,
  type StickerItem,
  type StickyItem,
  type StrokeItem,
  type TextItemModel,
} from 'jody-kit/items';
import { STICKERS } from 'jody-kit/tokens';
import { mockApi } from '../../src/board/react/mockApi';

const meta = {
  title: 'Items/Notes/Text, ink and stickers',
  // the app's look keeps faint tags on stickies: contrast is checked on the app
  parameters: { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } },
  decorators: [
    (S) => (
      <div className="bg-canvas p-10">
        <S />
      </div>
    ),
  ],
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const strokeOf = (seed: string) => noteItems.find((d) => d.type === 'stroke')!.sample(seed)[0] as StrokeItem;

export const Strokes: Story = {
  render: () => (
    <div className="flex flex-wrap gap-10">
      {['a', 'b'].map((s) => {
        const it = strokeOf(s);
        return <Stroke key={s} item={it} />;
      })}
      <Stroke
        item={{
          ...strokeOf('c'),
          data: {
            points: [
              [0, 0],
              [40, 50],
              [90, 10],
              [140, 60],
              [180, 20],
            ],
            width: 6,
            color: 'var(--acc)',
          },
        }}
      />
    </div>
  ),
};

export const Stickers: Story = {
  render: () => (
    <div className="flex flex-wrap gap-4">
      {Object.keys(STICKERS).map((k) => (
        <StickerGlyph key={k} kind={k} />
      ))}
    </div>
  ),
};

const host: StickyItem = {
  id: 'h',
  type: 'sticky',
  x: 0,
  y: 0,
  w: 160,
  h: 112,
  by: 'you',
  data: { text: 'Pricing page needs a clearer headline' },
};
const sticker = (data: StickerItem['data']): StickerItem => ({
  id: `k${data.kind}`,
  type: 'sticker',
  x: 0,
  y: 0,
  w: 30,
  h: 30,
  rot: 8,
  parent: { id: 'h' },
  data,
});

export const OnACard: Story = {
  render: () => (
    <div className="flex gap-48">
      <div className="relative z-10" style={{ width: 160, height: 112 }}>
        <Sticky item={host} api={mockApi(host)} />
        <div className="absolute" style={{ left: 142, top: -12 }}>
          <Sticker
            item={sticker({ kind: 'heart', note: 'Love this', noteMode: 'always' })}
            api={mockApi(sticker({ kind: 'heart' }))}
          />
        </div>
      </div>
      <div className="relative" style={{ width: 160, height: 112 }}>
        <Sticky item={host} api={mockApi(host)} />
        <div className="absolute" style={{ left: 142, top: -12 }}>
          <Sticker
            item={sticker({
              kind: 'question',
              pulse: true,
              question: { text: 'Should this go to the whole team?', options: ['Yes', 'Only leads'] },
            })}
            api={mockApi(sticker({ kind: 'question' }))}
          />
        </div>
      </div>
    </div>
  ),
};

function LiveText({ initial }: { initial: TextItemModel }) {
  const [item, setItem] = useState(initial);
  const [editing, setEditing] = useState(true);
  return (
    <div style={{ width: item.w, minHeight: item.h }} onDoubleClick={() => setEditing(true)}>
      <TextItem item={item} api={mockApi(item, { editing, onChange: setItem, onEditing: setEditing })} />
    </div>
  );
}

export const Text: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      <TextItem
        item={{ id: 't', type: 'text', x: 0, y: 0, w: 260, h: 32, data: { text: 'Q3 planning' } }}
        api={mockApi({ id: 't', type: 'text', x: 0, y: 0, w: 260, h: 32, data: { text: 'Q3 planning' } })}
      />
      <LiveText initial={{ id: 't2', type: 'text', x: 0, y: 0, w: 260, h: 32, data: { text: '' } }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.type(c.getByRole('textbox'), 'Open questions{Enter}');
    await expect(c.getByText('Open questions')).toBeInTheDocument();
  },
};

export const Ports: Story = {
  render: () => (
    <div className="relative" style={{ width: 260, height: 140 }}>
      <div className="absolute" style={{ left: 50, top: 14, width: 160, height: 112 }}>
        <Sticky item={host} api={mockApi(host)} />
      </div>
      <PortDots box={{ x: 50, y: 14, w: 160, h: 112 }} />
    </div>
  ),
};
