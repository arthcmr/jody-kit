import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Keys, formatHotkey } from 'jody-kit/shortcuts';

const SPECS = ['n', ',', '?', 'mod+k', 'mod+shift+z', 'alt+enter', 'g d', 'shift+1', 'esc'];

const meta = {
  title: 'Overlays/Keys',
  component: Keys,
  args: { keys: 'mod+k' },
} satisfies Meta<typeof Keys>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Hotkey specs as keycaps, Mac and PC. */
export const Table: Story = {
  render: () => (
    <table className="text-sm">
      <thead>
        <tr className="text-left text-ink-2">
          <th className="pr-6 font-medium">Spec</th>
          <th className="pr-6 font-medium">Mac</th>
          <th className="font-medium">PC</th>
        </tr>
      </thead>
      <tbody>
        {SPECS.map((s) => (
          <tr key={s}>
            <td className="py-1 pr-6 font-mono text-ink-2">{s}</td>
            <td className="py-1 pr-6">
              <Keys keys={s} mac />
            </td>
            <td className="py-1">
              <Keys keys={s} mac={false} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByText('⌘').length).toBeGreaterThan(0);
    await expect(formatHotkey('mod+shift+z', { mac: false })).toBe('Ctrl+Shift+Z');
  },
};
