import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { PromptNode, type PromptData, type PromptItem, type PromptVar } from 'jody-kit/items';
import { mockApi } from '../../src/board/react/mockApi';
import { Box } from './_mediaArt';

const meta = { title: 'Items/PromptNode', parameters: { layout: 'centered' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const VARS: PromptVar[] = [
  { n: 1, edge: 'e1', value: 'Harbor at dawn, a photo of boats' },
  { n: 2, edge: 'e2', value: 'Keep it under 40 words' },
];
const MODELS = [
  { id: 'fast', label: 'Fast' },
  { id: 'deep', label: 'Deep' },
];

function Node({
  data,
  w = 460,
  h = 360,
  vars = [],
  ...props
}: { data: Partial<PromptData>; w?: number; h?: number; vars?: PromptVar[] } & Partial<
  React.ComponentProps<typeof PromptNode>
>) {
  const [item, setItem] = useState<PromptItem>({
    id: 'p',
    type: 'prompt',
    x: 0,
    y: 0,
    w,
    h,
    data: { text: '', ...data },
  });
  return (
    <Box w={w} h={h} style={{ margin: 16 }}>
      <PromptNode
        item={item}
        api={mockApi(item, { onChange: setItem, selected: false })}
        vars={vars}
        models={MODELS}
        onModelChange={(model) => setItem({ ...item, data: { ...item.data, model } })}
        onConnectStart={() => {}}
        {...props}
      />
    </Box>
  );
}

export const Empty: Story = { render: () => <Node data={{}} /> };
export const WithText: Story = {
  render: () => (
    <Node data={{ text: 'Write a caption for the harbor photo in a calm voice.' }} onRun={async () => {}} />
  ),
};
export const WithVariables: Story = {
  render: () => (
    <Node data={{ text: 'Describe {{var:e1}}. Constraint: {{var:e2}}.' }} vars={VARS} onRun={async () => {}} />
  ),
};
export const SourceOnly: Story = {
  render: () => (
    <Node
      data={{ text: 'Describe {{var:e1}}. Constraint: {{var:e2}}. {{var:gone}}', varDisplay: 'source' }}
      vars={VARS}
      onRun={async () => {}}
    />
  ),
};
export const Running: Story = {
  render: () => (
    <Node
      data={{ text: 'Describe {{var:e1}}.', running: true, answer: 'Soft light on the water, three small boats' }}
      vars={VARS}
      onRun={async () => {}}
    />
  ),
};
export const Answered: Story = {
  render: () => (
    <Node
      data={{
        text: 'Describe {{var:e1}}.',
        answer: 'Soft light on the water, three small boats tied up at a quiet pier.',
      }}
      vars={VARS}
      onRun={async () => {}}
    />
  ),
};
export const ErrorState: Story = {
  render: () => (
    <Node
      data={{ text: 'Describe {{var:e1}}.', error: 'The model is busy. Try again in a moment.' }}
      vars={VARS}
      onRun={async () => {}}
    />
  ),
};
export const Selected: Story = { render: () => <Node data={{ text: 'Hello' }} onRun={async () => {}} /> };
export const Small: Story = {
  render: () => (
    <Node
      data={{ text: 'Describe {{var:e1}}.', answer: 'Soft light on the water.' }}
      vars={VARS}
      w={300}
      h={300}
      onRun={async () => {}}
    />
  ),
};

async function* stream() {
  for (const c of ['Soft light ', 'on the water, ', 'three small boats.']) {
    await new Promise((r) => setTimeout(r, 40));
    yield c;
  }
}

/** Run calls `onRun(prompt, vars, signal)` with chips filled in, then shows the answer as it streams. */
export const RunStreams: Story = {
  args: { onRun: fn((_p: string, _v: PromptVar[], _s: AbortSignal) => stream()) } as never,
  render: (args) => (
    <Node data={{ text: 'Describe {{var:e1}}.' }} vars={VARS} onRun={(args as unknown as { onRun: never }).onRun} />
  ),
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Ask Jody' }));
    const onRun = (args as unknown as { onRun: ReturnType<typeof fn> }).onRun;
    await expect(onRun).toHaveBeenCalledWith(
      'Describe Harbor at dawn, a photo of boats.',
      [VARS[0]],
      expect.any(AbortSignal),
    );
    await waitFor(() =>
      expect(c.getByRole('region', { name: 'Answer' })).toHaveTextContent(
        'Soft light on the water, three small boats.',
      ),
    );
  },
};
