import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { JsonViewer } from 'jody-kit/devtools';
import { STATE_SAMPLE } from './_data';

const onCopy = fn();

const meta = {
  title: 'Dev tools/JsonViewer',
  component: JsonViewer,
  args: { value: STATE_SAMPLE, label: 'Board state' },
  decorators: [
    (Story) => (
      <div className="w-[420px] max-w-full rounded-xl border border-line bg-paper p-3">
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Collapsible JSON tree for inspecting state. Handles cycles, functions, Maps, Sets, dates, throwing getters and very long arrays and strings.',
      },
    },
  },
} satisfies Meta<typeof JsonViewer>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('tree', { name: 'Board state' })).toBeInTheDocument();
    await expect(c.queryByText('"unified"')).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Expand camera' }));
    await expect(c.getByText('0.9')).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Collapse camera' }));
    await expect(c.queryByText('0.9')).toBeNull();
  },
};

export const ExpandAndCopy: Story = {
  args: { onCopy },
  play: async ({ canvasElement }) => {
    onCopy.mockClear();
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Expand all' }));
    await expect(c.getByText('"Send the proposal"')).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Collapse all' }));
    await expect(c.queryByText('"unified"')).toBeNull();
    await userEvent.click(c.getByRole('button', { name: 'Copy JSON' }));
    await expect(onCopy).toHaveBeenCalledTimes(1);
  },
};

const circular: Record<string, unknown> = {
  name: 'loop',
  when: new Date('2025-01-02T03:04:05.000Z'),
  tags: new Set(['a', 'b']),
  run: function start() {},
  big: 10n,
};
circular.self = circular;
export const AwkwardValues: Story = { args: { value: circular, defaultDepth: 2 } };

export const LongList: Story = {
  args: {
    value: { numbers: Array.from({ length: 300 }, (_, i) => i * 3), note: 'x'.repeat(400) },
    defaultDepth: 2,
    limits: { limit: 8, maxString: 60 },
  },
};
export const Empty: Story = { args: { value: undefined } };
