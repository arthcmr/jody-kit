import type { Meta, StoryObj } from '@storybook/react-vite';
import { Tag, type TagTone } from 'jody-kit/primitives';

const TONES: TagTone[] = ['dark', 'soft', 'neutral'];
const meta = { title: 'Primitives/Tag', component: Tag, args: { children: 'Built in' } } satisfies Meta<typeof Tag>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Tones: Story = {
  render: (args) => (
    <div className="flex items-center gap-3">
      {TONES.map((t) => (
        <Tag key={t} {...args} tone={t}>
          {t}
        </Tag>
      ))}
    </div>
  ),
};
