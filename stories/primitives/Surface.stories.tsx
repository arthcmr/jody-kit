import type { Meta, StoryObj } from '@storybook/react-vite';
import { Surface, type SurfacePadding, type SurfaceRadius, type SurfaceVariant } from 'jody-kit/primitives';

const VARIANTS: SurfaceVariant[] = ['flat', 'raised', 'inset'];
const PADS: SurfacePadding[] = ['none', 'sm', 'md'];
const RADII: SurfaceRadius[] = ['sm', 'md', 'lg', 'xl', 'card'];

const meta = {
  title: 'Primitives/Surface',
  component: Surface,
  args: { children: 'Surface content' },
  argTypes: {
    variant: { control: 'inline-radio', options: VARIANTS },
    padding: { control: 'inline-radio', options: PADS },
    radius: { control: 'select', options: RADII },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Base container. Reads `--rad-card`, `--card-pad`, `--card-in`, `--card-out` when the host defines them.',
      },
    },
  },
} satisfies Meta<typeof Surface>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { args: { padding: 'md' } };

export const Variants: Story = {
  render: (args) => (
    <div className="flex gap-4 rounded-3xl bg-[color:var(--canvas)] p-6">
      {VARIANTS.map((v) => (
        <Surface key={v} {...args} variant={v} padding="md" className="w-40">
          {v}
        </Surface>
      ))}
    </div>
  ),
};

export const Paddings: Story = {
  render: (args) => (
    <div className="flex gap-4">
      {PADS.map((p) => (
        <Surface key={p} {...args} padding={p}>
          padding {p}
        </Surface>
      ))}
    </div>
  ),
};

export const Radii: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-4">
      {RADII.map((r) => (
        <Surface key={r} {...args} radius={r} padding="md" className="w-28">
          {r}
        </Surface>
      ))}
    </div>
  ),
};

export const Interactive: Story = { args: { interactive: true, padding: 'md', tabIndex: 0, role: 'button' } };
