import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { EdgeLayer, type EdgeRecord } from 'jody-kit/items';

const meta = { title: 'Items/EdgeLayer', parameters: { layout: 'fullscreen' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const boxes = {
  a: { x: 40, y: 40, w: 200, h: 140, type: 'media' },
  b: { x: 420, y: 20, w: 240, h: 160, type: 'prompt' },
  c: { x: 60, y: 260, w: 180, h: 110, type: 'sticky' },
  d: { x: 440, y: 280, w: 180, h: 110 },
};
const Card = ({ id }: { id: keyof typeof boxes }) => {
  const b = boxes[id];
  return (
    <div
      style={{
        position: 'absolute',
        left: b.x,
        top: b.y,
        width: b.w,
        height: b.h,
        borderRadius: 18,
        border: '1px solid var(--pline)',
        background: 'var(--panel)',
      }}
    />
  );
};
const EDGES: EdgeRecord[] = [
  { id: 'l1', from: 'a', to: 'b' },
  { id: 'r1', from: 'c', fs: 'e', to: 'd', ts: 'w' },
  { id: 'r2', from: 'b', fs: 's', tx: 540, ty: 240 },
];

function Scene({ initial = [] as string[], edges = EDGES }: { initial?: string[]; edges?: EdgeRecord[] }) {
  const [sel, setSel] = useState(initial);
  const [list, setList] = useState(edges);
  return (
    <div
      data-testid="scene"
      style={{
        position: 'relative',
        width: 720,
        height: 440,
        margin: 24,
        background: 'var(--panel2)',
        borderRadius: 16,
      }}
    >
      <EdgeLayer
        edges={list}
        boxes={boxes}
        selected={sel}
        onSelect={(id, add) => setSel(add ? [...sel, id] : [id])}
        onRemove={(id) => setList(list.filter((e) => e.id !== id))}
      />
      {(['a', 'b', 'c', 'd'] as const).map((id) => (
        <Card key={id} id={id} />
      ))}
    </div>
  );
}

/** Empty: no edges draw nothing. */
export const Empty: Story = { render: () => <Scene edges={[]} /> };
export const Filled: Story = { render: () => <Scene /> };
export const Selected: Story = { render: () => <Scene initial={['l1', 'r1']} /> };
export const Select: Story = {
  render: () => <Scene />,
  play: async ({ canvasElement }) => {
    const scene = within(canvasElement).getByTestId('scene');
    const line = scene.querySelector('[data-kind="line"]')!;
    await userEvent.click(line.querySelector('.jk-edge-hit')!);
    await expect(line).toHaveAttribute('data-selected');
  },
};
