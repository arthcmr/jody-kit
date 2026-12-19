import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ArrowRight, Plus } from 'lucide-react';
import { Button, type ButtonShape, type ButtonSize, type ButtonVariant } from 'jody-kit/primitives';

const VARIANTS: ButtonVariant[] = ['primary', 'ink', 'secondary', 'outline', 'ghost', 'subtle', 'danger', 'link'];
const SIZES: ButtonSize[] = ['sm', 'md', 'lg'];
const SHAPES: ButtonShape[] = ['rounded', 'pill'];

// Known fidelity issue (docs/03 section 8): jody-app's accent button is white on #0B99FF, 2.99:1, under AA 4.5:1.
// Kept for fidelity and logged in docs/FEATURE_MAP.md; only color-contrast is relaxed, and only on stories that show it.
const ACCENT_CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = {
  title: 'Primitives/Button',
  component: Button,
  args: { children: 'Save changes', onClick: fn() },
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
    size: { control: 'inline-radio', options: SIZES },
    shape: { control: 'inline-radio', options: SHAPES },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Unifies jody-app `.jd-btn`, alvo Button and the inline button looks. Source: newtab/styles.css `.jd-btn`.',
      },
    },
  },
} satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  parameters: ACCENT_CONTRAST_KNOWN,
  render: (args) => (
    <div className="flex flex-col gap-4">
      {SHAPES.map((shape) => (
        <div key={shape} className="flex flex-wrap items-center gap-3">
          {VARIANTS.map((variant) => (
            <Button key={variant} {...args} variant={variant} shape={shape}>
              {variant}
            </Button>
          ))}
        </div>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-center gap-3">
      {SIZES.map((size) => (
        <Button key={size} {...args} size={size}>
          Size {size}
        </Button>
      ))}
    </div>
  ),
};

export const Primary: Story = {
  args: { variant: 'primary', children: 'Set up my board' },
  parameters: ACCENT_CONTRAST_KNOWN,
};
export const Ink: Story = { args: { variant: 'ink', shape: 'pill', children: 'Start my brief' } };
export const Outline: Story = { args: { variant: 'outline', shape: 'pill', children: 'Approve' } };
export const Link: Story = { args: { variant: 'link', children: 'See all' } };
export const WithIcon: Story = { args: { icon: <Plus size={16} aria-hidden />, children: 'Add card' } };
export const WithKbd: Story = {
  args: { variant: 'primary', kbd: '⏎', children: 'Send' },
  parameters: ACCENT_CONTRAST_KNOWN,
};
export const TrailingIcon: Story = {
  args: {
    variant: 'ink',
    shape: 'pill',
    children: (
      <>
        Continue <ArrowRight size={16} aria-hidden />
      </>
    ),
  },
};
export const Disabled: Story = { args: { disabled: true } };

export const ClickTest: Story = {
  args: { variant: 'ink', children: 'Click me' },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Click me' });
    await expect(button).toHaveAttribute('type', 'button');
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
    button.blur();
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
};

export const DisabledDoesNotFire: Story = {
  args: { disabled: true, children: 'Unavailable' },
  play: async ({ args, canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Unavailable' });
    await expect(button).toBeDisabled();
    await userEvent.click(button, { pointerEventsCheck: 0 });
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};
