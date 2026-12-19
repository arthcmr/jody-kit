import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Bell, Settings } from 'lucide-react';
import { IconButton, type IconButtonShape, type IconButtonSize, type IconButtonVariant } from 'jody-kit/primitives';

const SIZES: IconButtonSize[] = [28, 32, 40, 44];
const SHAPES: IconButtonShape[] = ['round', 'squircle'];
const VARIANTS: IconButtonVariant[] = ['ghost', 'outline', 'solid'];

// Known fidelity issue (docs/03 section 8): the accent count bubble is white on #0B99FF, 2.99:1, under AA 4.5:1.
const ACCENT_CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = {
  title: 'Primitives/IconButton',
  component: IconButton,
  args: { label: 'Settings', children: <Settings size={18} aria-hidden />, onClick: fn() },
  argTypes: {
    size: { control: 'inline-radio', options: SIZES },
    shape: { control: 'inline-radio', options: SHAPES },
    variant: { control: 'inline-radio', options: VARIANTS },
  },
  parameters: {
    docs: { description: { component: 'Unifies `.jd-ib` and the chrome toolbar buttons. Label is required.' } },
  },
} satisfies Meta<typeof IconButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Grid: Story = {
  render: (args) => (
    <div className="flex flex-col gap-4">
      {VARIANTS.map((variant) =>
        SHAPES.map((shape) => (
          <div key={`${variant}-${shape}`} className="flex items-center gap-3">
            <span className="w-32 text-xs text-ink-2">
              {variant} {shape}
            </span>
            {SIZES.map((size) => (
              <IconButton
                key={size}
                {...args}
                variant={variant}
                shape={shape}
                size={size}
                label={`${variant} ${shape} ${size}`}
              />
            ))}
          </div>
        )),
      )}
    </div>
  ),
};

export const States: Story = {
  parameters: ACCENT_CONTRAST_KNOWN,
  render: (args) => (
    <div className="flex items-center gap-3">
      <IconButton {...args} variant="outline" size={44} label="Idle" />
      <IconButton {...args} variant="outline" size={44} active label="Active" />
      <IconButton {...args} variant="outline" size={44} disabled label="Disabled" />
      <IconButton {...args} variant="outline" size={44} badge={3} label="With badge">
        <Bell size={18} aria-hidden />
      </IconButton>
    </div>
  ),
};

export const ClickTest: Story = {
  play: async ({ args, canvasElement }) => {
    const b = within(canvasElement).getByRole('button', { name: 'Settings' });
    await userEvent.click(b);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
    b.blur();
    await userEvent.tab();
    await expect(b).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
};
