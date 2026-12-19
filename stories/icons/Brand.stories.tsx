import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { GoogleButton, GoogleG, JodyCursorArrow, JodyCursorArrowOrange, JodyDot, JodyIcon, JodyLogo, IconSlackMark, Wordmark } from 'jody-kit/icons';

const meta = {
  title: 'Icons/Brand',
  parameters: { layout: 'centered' },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

// A tiny inline SVG stands in for the app's image files: the kit ships no binary assets.
const J_SRC = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="black"/><path d="M14 5v9a3 3 0 0 1-6 0" stroke="white" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>')}`;

/** The wordmark in the logo font (no `src`), then as an image when a URL is given. */
export const Marks: Story = {
  render: () => (
    <div className="grid grid-cols-[auto_auto] items-center gap-x-8 gap-y-5 p-6 text-ink">
      <span className="text-[12px] text-ink-2">Wordmark, text</span>
      <Wordmark />
      <span className="text-[12px] text-ink-2">JodyIcon, fallback</span>
      <JodyIcon size={32} />
      <span className="text-[12px] text-ink-2">JodyIcon, image</span>
      <JodyIcon src={J_SRC} size={32} />
      <span className="text-[12px] text-ink-2">JodyDot</span>
      <JodyDot />
      <span className="text-[12px] text-ink-2">JodyLogo, unpinned</span>
      <JodyLogo fixed={false} />
      <span className="text-[12px] text-ink-2">Cursor arrow</span>
      <span className="flex items-center gap-3">
        <JodyCursorArrow size={40} />
        <JodyCursorArrowOrange size={40} />
      </span>
      <span className="text-[12px] text-ink-2">Google G, Slack</span>
      <span className="flex items-center gap-3">
        <GoogleG size={40} />
        <IconSlackMark size={40} />
      </span>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('img', { name: 'jody' })).toBeInTheDocument();
  },
};

export const GoogleSignIn: Story = {
  render: () => (
    <div className="flex flex-col items-start gap-3 p-6">
      <GoogleButton theme="light" onClick={fn()} />
      <div className="rounded-xl bg-[color:var(--canvas)] p-4">
        <GoogleButton theme="dark" />
      </div>
      <GoogleButton busy />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getAllByRole('button', { name: 'Sign in with Google' })[0]).toBeEnabled();
    await expect(c.getByRole('button', { name: /Signing in/ })).toBeDisabled();
    await userEvent.tab();
  },
};
