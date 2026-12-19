// The card widgets as board declarations, rendered through mockApi: empty, filled (sample data) and at two sizes.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { cardWidgets, CardsHostProvider } from 'jody-kit/widgets';
import type { Item } from 'jody-kit/board/core';
import { mockApi } from '../../src/board/react/mockApi';
import { ACCENT_CONTRAST_KNOWN, Cell, Sheet } from './_cardsShared';

const SIZES: [number, number][] = [
  [300, 380],
  [420, 460],
];

function Gallery({ filled }: { filled: boolean }) {
  return (
    <CardsHostProvider value={{}}>
      <Sheet>
        {cardWidgets.map((w) =>
          SIZES.map(([sw, sh]) => {
            const item: Item = {
              id: `${w.type}1`,
              type: w.type,
              x: 0,
              y: 0,
              w: sw,
              h: sh,
              // Brief cards are landmarks: give each one in the gallery its own name.
              data: {
                ...(filled ? w.sample(1) : {}),
                ...(w.type === 'brief' || w.type === 'testcard' ? { title: `${w.type} ${sw}px` } : {}),
              },
            };
            const Render = w.render;
            return (
              <Cell
                key={`${w.type}${sw}`}
                label={`${w.type} ${filled ? 'filled' : 'empty'}, ${sw}px`}
                width={sw}
                height={w.type === 'brief' || w.type === 'testcard' ? sh : undefined}
              >
                <Render item={item} api={mockApi(item)} />
              </Cell>
            );
          }),
        )}
      </Sheet>
    </CardsHostProvider>
  );
}

const meta = {
  title: 'Widgets/Cards/Board declarations',
  parameters: { layout: 'fullscreen', ...ACCENT_CONTRAST_KNOWN },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Filled: Story = { render: () => <Gallery filled /> };
export const FilledDark: Story = { render: () => <Gallery filled />, globals: { theme: 'dark' } };
export const Empty: Story = { render: () => <Gallery filled={false} /> };
export const LegacyTestcardFolded: Story = {
  render: () => {
    const w = cardWidgets.find((x) => x.type === 'testcard')!;
    const item: Item = { id: 't', type: 'testcard', x: 0, y: 0, w: 340, h: 72, fold: true, data: {} };
    const Render = w.render;
    return (
      <div style={{ width: 340, height: 72, margin: 16 }}>
        <Render item={item} api={mockApi(item)} />
      </div>
    );
  },
};
