import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within, screen } from 'storybook/test';
import { Dock, Gallery, GalleryPanel, type DockStatus } from 'jody-kit/navigation';
import { ENTRIES, GROUPS, TOOLS } from './_data';

function Demo({
  status,
  phone,
  hideTools,
  context,
}: {
  status?: DockStatus;
  phone?: boolean;
  hideTools?: boolean;
  context?: boolean;
}) {
  const [tool, setTool] = useState('select');
  const [picked, setPicked] = useState('');
  return (
    <div className="relative h-[360px] bg-canvas">
      <div className="absolute inset-x-4 bottom-4 flex flex-col items-center gap-2">
        {picked && <p className="text-[13px] text-mute">Picked: {picked}</p>}
        <Dock
          className="static"
          breakpoint={phone ? 'phone' : 'desktop'}
          tools={TOOLS}
          activeTool={tool}
          onToolSelect={setTool}
          status={status}
          hideTools={hideTools}
          context={context ? { label: 'Call the printer' } : null}
          onClearContext={fn()}
          onSubmit={fn()}
          onMic={fn()}
          onRecord={fn()}
          renderGallery={({ open, setOpen, anchorRef }) => (
            <Gallery
              open={open}
              onOpenChange={setOpen}
              anchor={anchorRef}
              entries={ENTRIES}
              groups={GROUPS}
              onPick={(e) => setPicked(e.title)}
            />
          )}
        />
      </div>
    </div>
  );
}

const meta = { title: 'Navigation/Dock', parameters: { layout: 'fullscreen', a11y: { test: 'error' } } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** Tools, add button, prompt, mic and record. The active tool is pressed. */
export const Default: Story = {
  render: () => <Demo />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: /^Pan/ }));
    await expect(c.getByRole('button', { name: /^Pan/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(c.getByRole('button', { name: /^Select/ })).toHaveAttribute('aria-pressed', 'false');
  },
};

export const Listening: Story = { render: () => <Demo status="listening" /> };
export const Thinking: Story = { render: () => <Demo status="thinking" /> };
export const WithContext: Story = {
  render: () => <Demo context />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Call the printer')).toBeInTheDocument();
  },
};
export const PromptOnly: Story = { render: () => <Demo hideTools /> };

/** Phone: two tools stay, the rest go into More. */
export const Phone: Story = {
  render: () => <Demo phone />,
  globals: { viewport: { value: 'phone' } },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'More tools' }));
    await expect(await screen.findByRole('menuitem', { name: /Sticky note/ })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
  },
};

/** The add gallery opened from the dock: search, tabs and keyboard picking. */
export const AddGallery: Story = {
  render: () => <Demo />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: /^Add/ }));
    const search = await screen.findByRole('searchbox').catch(() => screen.findByRole('textbox', { name: /search/i }));
    await userEvent.type(search, 'matrix');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => expect(c.getByText('Picked: Priority matrix')).toBeInTheDocument());
  },
};

/** The gallery panel on its own. */
export const GalleryContent: StoryObj = {
  render: function Render() {
    const [picked, setPicked] = useState('none');
    return (
      <div className="w-[420px] p-6">
        <GalleryPanel
          entries={ENTRIES}
          groups={GROUPS}
          onPick={(e) => setPicked(e.title)}
          onClose={() => {}}
          autoFocus={false}
        />
        <p className="mt-2 text-[13px] text-mute">Picked: {picked}</p>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('tab', { name: 'Planning' }));
    await expect(c.getByText('Timeline')).toBeInTheDocument();
  },
};
