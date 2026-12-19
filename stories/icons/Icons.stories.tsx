import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ICON_GROUPS, IconX, IconCheck, IconRecord, SevenSegmentDigit } from 'jody-kit/icons';

interface GalleryProps {
  size: number;
  strokeWidth?: number;
}

function Gallery({ size, strokeWidth }: GalleryProps) {
  return (
    <div className="space-y-6 p-4 text-ink">
      {Object.entries(ICON_GROUPS).map(([group, icons]) => (
        <section key={group} aria-label={group}>
          <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-ink-2">{group}</h3>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-2 p-0">
            {Object.entries(icons).map(([name, Icon]) => (
              <li key={name} data-icon={name} className="flex flex-col items-center gap-2 rounded-xl border border-line bg-paper p-3">
                <span className="grid h-14 place-items-center">
                  <Icon size={size} {...(strokeWidth ? { strokeWidth } : {})} />
                </span>
                <span className="max-w-full truncate text-[11px] text-ink-2" title={name}>
                  {name}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const meta = {
  title: 'Icons/Gallery',
  component: Gallery,
  args: { size: 28 },
  argTypes: {
    size: { control: { type: 'range', min: 12, max: 64, step: 2 } },
    strokeWidth: { control: { type: 'range', min: 1, max: 4, step: 0.2 } },
  },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Gallery>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Every `createIcon` icon, grouped by file, with its export name. Use the controls to change size and stroke. */
export const All: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('IconX')).toBeInTheDocument();
    await expect(canvasElement.querySelectorAll('li svg').length).toBeGreaterThan(60);
  },
};

export const Large: Story = { args: { size: 48 } };

export const Small: Story = { args: { size: 16 } };

/** The contract: decorative by default, named with `title`, recolored with `currentColor`. */
export const Contract: StoryObj = {
  render: () => (
    <div className="flex flex-wrap items-center gap-6 p-6 text-ink">
      <span className="flex items-center gap-2 text-[13px]">
        <IconX size={24} /> decorative
      </span>
      <span className="flex items-center gap-2 text-[13px]">
        <IconCheck size={24} title="Done" className="text-[color:var(--acc)]" /> with a title (role=img)
      </span>
      <span className="flex items-center gap-2 text-[13px]">
        <IconRecord size={24} strokeWidth={3} /> thicker stroke
      </span>
      <span className="flex items-center gap-1 text-[13px]">
        <SevenSegmentDigit digit={4} size={40} />
        <SevenSegmentDigit digit={2} size={40} /> seven-segment
      </span>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('img', { name: 'Done' })).toBeInTheDocument();
  },
};
