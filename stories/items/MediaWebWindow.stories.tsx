import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, screen, userEvent, within } from 'storybook/test';
import { WebWindow, deviceById, type WebData, type WebFrameInfo, type WebItem, type WebState } from 'jody-kit/items';
import { mockApi } from '../../src/board/react/mockApi';
import { Box, pageArt } from './_mediaArt';

const meta = { title: 'Items/WebWindow', parameters: { layout: 'centered' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

// a static page instead of a live frame
const frame = (_src: string, f: WebFrameInfo) => (
  <div className={f.className} style={f.style} data-fill={f.fit ? undefined : ''} data-device={f.fit ? '' : undefined}>
    <img
      src={pageArt(f.device.w ? 210 : 260)}
      alt=""
      style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }}
    />
  </div>
);

function Win({ data, w = 640, h = 480, state }: { data: WebData; w?: number; h?: number; state?: WebState }) {
  const [item, setItem] = useState<WebItem>({ id: 'w', type: 'web', x: 0, y: 0, w, h, data });
  return (
    <Box w={item.w} h={item.h}>
      <WebWindow
        item={item}
        api={{
          ...mockApi(item),
          update: (d) => setItem((i) => ({ ...i, data: { ...i.data, ...d } })),
          patch: (v) => setItem((i) => ({ ...i, ...v })),
        }}
        state={state}
        renderFrame={frame}
        onOpenTab={() => {}}
        onOpenSplit={() => {}}
        onRecord={() => {}}
        onAllowEmbed={() => {}}
      />
    </Box>
  );
}

export const Responsive: Story = { render: () => <Win data={{ url: 'https://studio.example.org/launch' }} /> };
export const Empty: Story = { render: () => <Win data={{}} /> };
export const Laptop: Story = {
  render: () => <Win data={{ url: 'https://studio.example.org/launch', device: 'laptop' }} w={640} h={440} />,
};
export const Phone: Story = {
  render: () => <Win data={{ url: 'https://studio.example.org/launch', device: 'iphone-16' }} w={360} h={720} />,
};
export const SmallWindow: Story = {
  render: () => <Win data={{ url: 'https://studio.example.org/launch' }} w={420} h={340} />,
};
export const Loading: Story = {
  render: () => <Win data={{ url: 'https://studio.example.org/launch' }} state="loading" />,
};
export const Blocked: Story = {
  render: () => <Win data={{ url: 'https://studio.example.org/launch' }} state="blocked" />,
};
export const ErrorState: Story = {
  render: () => <Win data={{ url: 'https://studio.example.org/launch' }} state="error" />,
};

/** Pick a preset from the size menu, then switch to Mobile: the device, the saved presets and the window size follow. */
export const DevicePresetSwitch: Story = {
  render: () => <Win data={{ url: 'https://studio.example.org/launch' }} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: /Screen size/ }));
    await userEvent.click(await screen.findByRole('menuitemradio', { name: /MacBook Pro 14/ }));
    await expect(c.getByRole('button', { name: /Screen size/ })).toHaveTextContent('MacBook Pro 14');
    await expect(c.getByRole('button', { name: /Screen size/ })).toHaveTextContent(
      `${deviceById('mbp14').w} × ${deviceById('mbp14').h}`,
    );
    await userEvent.click(c.getByRole('radio', { name: 'Mobile' }));
    await expect(c.getByRole('button', { name: /Screen size/ })).toHaveTextContent('iPhone 16');
    await expect(c.getByRole('radio', { name: 'Mobile' })).toBeChecked();
  },
};

/** D-113: the page ignores the pointer until clicked once; Escape lets go of it again. */
export const ClickToUse: Story = {
  render: () => <Win data={{ url: 'https://studio.example.org/launch' }} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('Click to use the page')).toBeInTheDocument();
    await userEvent.click(canvasElement.querySelector('[data-jk-part="use-page"]')!);
    await expect(canvasElement.querySelector('[data-jk-part="use-page"]')).toBeNull();
    await userEvent.keyboard('{Escape}');
    await expect(canvasElement.querySelector('[data-jk-part="use-page"]')).not.toBeNull();
  },
};

/** D-113, idle: the page shows but ignores the pointer until it is clicked once. */
export const Idle: Story = {
  render: () => <Win data={{ url: 'https://studio.example.org/launch' }} />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-jk-part="use-page"]')).not.toBeNull();
  },
};

/** D-113, live: after one click the page takes the pointer and the hint is gone. */
export const Live: Story = {
  render: () => <Win data={{ url: 'https://studio.example.org/launch' }} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(canvasElement.querySelector('[data-jk-part="use-page"]')!);
    await expect(canvasElement.querySelector('[data-jk-part="use-page"]')).toBeNull();
  },
};
