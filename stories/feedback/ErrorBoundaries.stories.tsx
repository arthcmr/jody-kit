import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { AppSafe, ItemSafe, Safe } from 'jody-kit/feedback';

const meta = {
  title: 'Feedback/ErrorBoundaries',
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '`Safe` (part of the chrome), `ItemSafe` (one board item) and `AppSafe` (whole app). Reporting and reload are callback props; storage is an optional adapter. Nothing here touches `localStorage` or `location`.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** Throws while `broken.value` is true. The error is thrown on purpose by the story. */
const broken = { value: true };
function Fragile({ label = 'Sticky note' }: { label?: string }) {
  if (broken.value) throw new Error('The sticky could not be drawn');
  return (
    <div className="grid h-full w-full place-items-center rounded-[12px] bg-paper-3 text-sm text-ink">
      {label} is fine now
    </div>
  );
}

export const ItemPlaceholder: Story = {
  name: 'ItemSafe',
  render: () => {
    broken.value = true;
    return (
      <div className="h-[140px] w-[220px]">
        <ItemSafe id="itm_demo" type="sticky" onRemove={fn()}>
          <Fragile />
        </ItemSafe>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    expect(await c.findByText('This card could not be shown')).toBeInTheDocument();
    broken.value = false;
    await userEvent.click(c.getByRole('button', { name: 'Try again' }));
    expect(await c.findByText('Sticky note is fine now')).toBeInTheDocument();
  },
};

export const ItemSizes: Story = {
  name: 'ItemSafe fills its container',
  render: () => {
    broken.value = true;
    return (
      <div className="flex items-start gap-4">
        {[
          [120, 56],
          [200, 112],
          [320, 200],
        ].map(([w, h]) => (
          <div key={w} style={{ width: w, height: h }}>
            <ItemSafe id={`itm_${w}`} type="sticky" onRemove={fn()}>
              <Fragile />
            </ItemSafe>
          </div>
        ))}
      </div>
    );
  },
};

export const ItemRemove: Story = {
  name: 'ItemSafe Remove',
  render: () => {
    broken.value = true;
    const Demo = () => {
      const [gone, setGone] = useState(false);
      return gone ? (
        <p className="text-sm text-ink-2">Card removed.</p>
      ) : (
        <div className="h-[112px] w-[200px]">
          <ItemSafe id="itm_9" type="note" onRemove={() => setGone(true)}>
            <Fragile />
          </ItemSafe>
        </div>
      );
    };
    return <Demo />;
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(await c.findByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(c.getByText('Card removed.')).toBeInTheDocument());
  },
};

export const PartOfChrome: Story = {
  name: 'Safe',
  render: () => {
    broken.value = true;
    const onError = fn();
    return (
      <div className="flex w-[360px] flex-col gap-3 text-sm text-ink">
        <div className="rounded-lg border border-line p-3">
          <Safe name="top bar" onError={onError}>
            <Fragile />
          </Safe>
          The broken part disappears; everything else stays.
        </div>
        <div className="rounded-lg border border-line p-3">
          <Safe name="dock" fallback={<span className="text-ink-2">Dock unavailable</span>}>
            <Fragile />
          </Safe>
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    expect(await c.findByText('Dock unavailable')).toBeInTheDocument();
    expect(c.getByText(/broken part disappears/)).toBeInTheDocument();
  },
};

export const WholeApp: Story = {
  name: 'AppSafe',
  parameters: { layout: 'fullscreen' },
  render: () => {
    broken.value = true;
    return (
      <AppSafe onReload={fn()} onCopy={fn()}>
        <Fragile />
      </AppSafe>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    expect(await c.findByRole('button', { name: 'Reload' })).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Copy details' }));
    expect(await c.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
  },
};

export const WholeAppStale: Story = {
  name: 'AppSafe (stale build)',
  parameters: { layout: 'fullscreen' },
  render: () => {
    function Stale(): never {
      throw new TypeError('Failed to fetch dynamically imported module: /assets/Frame-Cg.js');
    }
    // The first stale error calls onReload (a spy here); the screen still shows the "updated" copy.
    return (
      <AppSafe onReload={fn()}>
        <Stale />
      </AppSafe>
    );
  },
};
