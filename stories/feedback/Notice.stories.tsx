import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Banner, ErrorLine, Notice, type NoticeTone } from 'jody-kit/feedback';

const TONES: NoticeTone[] = ['info', 'success', 'warn', 'danger'];

const meta = {
  title: 'Feedback/Notice',
  component: Notice,
  args: { children: 'Your changes are saved on this device only.' },
  argTypes: { tone: { control: 'inline-radio', options: TONES } },
  parameters: {
    docs: {
      description: {
        component:
          'Inline message box (jody-app settings `Notice`), unified: info, success, warn and danger. Danger and `ErrorLine` use the single `danger` token.',
      },
    },
  },
} satisfies Meta<typeof Notice>;
export default meta;
type Story = StoryObj<typeof meta>;

const MESSAGES: Record<NoticeTone, string> = {
  info: 'Your changes are saved on this device only.',
  success: 'Your key works. Jody can read your board now.',
  warn: 'This board is large. Syncing may take a minute.',
  danger: 'We could not verify that key. Check it and try again.',
};

export const Playground: Story = {};

export const Tones: Story = {
  render: () => (
    <div className="flex w-[480px] max-w-full flex-col gap-3">
      {TONES.map((t) => (
        <Notice key={t} tone={t}>
          {MESSAGES[t]}
        </Notice>
      ))}
    </div>
  ),
};

export const WithGlyphAndTitle: Story = {
  render: () => (
    <div className="flex w-[480px] max-w-full flex-col gap-3">
      {TONES.map((t) => (
        <Notice key={t} tone={t} icon title={t[0]!.toUpperCase() + t.slice(1)}>
          {MESSAGES[t]}
        </Notice>
      ))}
    </div>
  ),
};

const onRetry = fn();
const onDismiss = fn();

export const ActionAndDismiss: Story = {
  render: () => {
    onRetry.mockClear();
    onDismiss.mockClear();
    return (
      <div className="w-[480px] max-w-full">
        <Notice tone="danger" icon action={{ label: 'Retry', onClick: onRetry }} onDismiss={onDismiss}>
          Sync failed. Your changes are safe.
        </Notice>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    expect(c.getByRole('alert')).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Retry' }));
    await userEvent.click(c.getByRole('button', { name: 'Dismiss' }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledOnce();
  },
};

export const Banners: Story = {
  render: () => (
    <div className="w-[640px] max-w-full overflow-hidden rounded-xl border border-line">
      {TONES.map((t) => (
        <Banner key={t} tone={t} onDismiss={() => {}}>
          {MESSAGES[t]}
        </Banner>
      ))}
    </div>
  ),
};

export const ErrorLines: Story = {
  render: () => (
    <div className="w-[320px]">
      <input className="ui-input w-full" aria-label="API key" aria-invalid defaultValue="sk-example" />
      <ErrorLine>That key was not accepted.</ErrorLine>
    </div>
  ),
  play: async ({ canvasElement }) => {
    expect(within(canvasElement).getByRole('alert')).toHaveTextContent('That key was not accepted.');
  },
};
