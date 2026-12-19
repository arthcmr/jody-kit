import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { Button } from 'jody-kit/primitives';
import { Lightbox, LightboxButton } from 'jody-kit/overlays';

// Synthetic artwork drawn inline, so stories need no network. Data URIs are allowed in stories (not in src).
const art = (hue: number, label: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},70%,72%)"/><stop offset="1" stop-color="hsl(${hue + 40},70%,52%)"/></linearGradient></defs><rect width="1600" height="1000" fill="url(#g)"/><text x="80" y="920" font-family="sans-serif" font-size="96" fill="white">${label}</text></svg>`,
  )}`;
const SLIDES = [art(200, 'Harbor at dawn'), art(20, 'Desert road'), art(120, 'Fern study')];

function Demo({ zoomPan = false, startOpen = true }: { zoomPan?: boolean; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [i, setI] = useState(0);
  return (
    <>
      <Button onClick={() => setOpen(true)}>View</Button>
      <Lightbox
        open={open}
        onClose={() => setOpen(false)}
        title={['Harbor at dawn', 'Desert road', 'Fern study'][i]}
        subtitle="harbor.png · 1.2 MB"
        icon={<FileText size={18} />}
        src={SLIDES[i]}
        alt="Synthetic gradient artwork"
        zoomPan={zoomPan}
        onPrev={() => setI((i + SLIDES.length - 1) % SLIDES.length)}
        onNext={() => setI((i + 1) % SLIDES.length)}
        actions={
          <LightboxButton label="Download">
            <Download size={17} />
          </LightboxButton>
        }
      />
    </>
  );
}

const meta = {
  title: 'Overlays/Lightbox',
  component: Lightbox,
  parameters: { layout: 'fullscreen' },
  args: { open: false, onClose: () => {}, title: 'File' },
} satisfies Meta<typeof Lightbox>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = { render: () => <Demo /> };
export const ZoomPan: Story = { render: () => <Demo zoomPan /> };

/** Click toggles fit and 100%, arrows step, Escape closes and returns focus. */
export const Interaction: Story = {
  render: () => <Demo startOpen={false} />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('button', { name: 'View' });
    await userEvent.click(trigger);
    const dlg = await screen.findByRole('dialog', { name: 'Harbor at dawn' });
    const img = within(dlg).getByRole('img');
    await userEvent.click(img);
    await expect(img).toHaveAttribute('data-fit', 'actual');
    await userEvent.keyboard('{ArrowRight}');
    await screen.findByRole('dialog', { name: 'Desert road' });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await expect(trigger).toHaveFocus();
  },
};
