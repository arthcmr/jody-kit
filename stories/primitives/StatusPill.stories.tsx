import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatusPill, type StatusPillTone } from 'jody-kit/primitives';

const TONES: StatusPillTone[] = ['neutral', 'blue', 'green', 'amber', 'red'];
const meta = { title: 'Primitives/StatusPill', component: StatusPill, args: { children: 'To do' } } satisfies Meta<
  typeof StatusPill
>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Tones: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <StatusPill>To do</StatusPill>
        <StatusPill tone="blue">Doing</StatusPill>
        <StatusPill tone="green">Done</StatusPill>
      </div>
      <div className="flex items-center gap-2">
        {TONES.map((t) => (
          <StatusPill key={t} tone={t} dot>
            {t}
          </StatusPill>
        ))}
      </div>
    </div>
  ),
};
