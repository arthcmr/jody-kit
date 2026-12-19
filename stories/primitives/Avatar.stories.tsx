import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { Bell } from 'lucide-react';
import { Avatar, type AvatarSize, type AvatarTone } from 'jody-kit/primitives';

const SIZES: AvatarSize[] = ['xs', 'sm', 'md', 'lg'];
const TONES: AvatarTone[] = ['blue', 'green', 'amber', 'violet', 'rose', 'neutral', 'ink'];
const PHOTO =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80'><rect width='80' height='80' fill='%23c9d6ea'/><circle cx='40' cy='32' r='14' fill='%2386a2c8'/><ellipse cx='40' cy='76' rx='26' ry='24' fill='%2386a2c8'/></svg>";

const meta = {
  title: 'Primitives/Avatar',
  component: Avatar,
  args: { name: 'Ada Lovelace' },
  argTypes: {
    size: { control: 'inline-radio', options: SIZES },
    tone: { control: 'select', options: [undefined, ...TONES] },
  },
  parameters: {
    docs: {
      description: {
        component: 'Photo, initials or icon. Source: jody-app Slack card and inbox avatars, chat footer avatar.',
      },
    },
  },
} satisfies Meta<typeof Avatar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-center gap-3">
      {SIZES.map((s) => (
        <Avatar key={s} {...args} size={s} />
      ))}
    </div>
  ),
};

export const InitialsTones: Story = {
  name: 'Initials (deterministic tone per name)',
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      {[
        'Ada Lovelace',
        'Grace Hopper',
        'Alan Turing',
        'Katherine Johnson',
        'Linus Torvalds',
        'Margaret Hamilton',
        'Dennis Ritchie',
      ].map((n) => (
        <Avatar key={n} name={n} />
      ))}
    </div>
  ),
};

export const ExplicitTones: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      {TONES.map((t) => (
        <Avatar key={t} name="Sam Rivera" tone={t} />
      ))}
    </div>
  ),
};

export const Photo: Story = { args: { src: PHOTO, name: 'Ada Lovelace', size: 'md' } };
export const PhotoFallsBack: Story = {
  args: { src: 'https://example.invalid/missing.png', name: 'Grace Hopper' },
  play: async ({ canvasElement }) => {
    const a = within(canvasElement).getByRole('img', { name: 'Grace Hopper' });
    await waitFor(() => expect(a).toHaveAttribute('data-kind', 'initials'));
  },
};
export const Icon: Story = {
  args: { name: undefined, icon: <Bell size={16} aria-hidden />, label: 'Notifications', tone: 'neutral' },
};
export const NoName: Story = { args: { name: undefined } };
export const Rounded: Story = { args: { shape: 'rounded', tone: 'blue' } };
