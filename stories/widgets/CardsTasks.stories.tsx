import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import {
  ImageCard,
  LinkCard,
  NoteCard,
  PageThumbCard,
  ResultCard,
  VoiceCard,
  imageSample,
  pagethumbSample,
  type ResultActions,
} from 'jody-kit/widgets';
import { ACCENT_CONTRAST_KNOWN, Cell, FIXED_TIME_ZONE, Sheet, WIDTHS } from './_cardsShared';

const meta = {
  title: 'Widgets/Cards/Task cards',
  parameters: { layout: 'padded', ...ACCENT_CONTRAST_KNOWN },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const TEXT =
  'Ask Maya about the finance budget before Friday.\nBring the Q1 numbers and the vendor quote.\nCheck the launch checklist and the hiring plan, then update the board with what changed this week and who owns each open item.\nSend notes after.';
const noop: ResultActions = {
  dismiss: fn(),
  choose: fn(),
  pickDraft: fn(),
  toggleStep: fn(),
  saveAsNote: fn(),
  complete: fn(),
  answer: fn(),
};
const TEAM = [
  { name: 'Maya', role: 'Finance', slack: '@maya' },
  { name: 'Tomas', role: 'Design', slack: '@tomas' },
];
const email = {
  drafts: [
    {
      tone: 'Warm, short',
      subject: 'Budget sign-off',
      body: 'Hi Maya,\n\nThe budget looks right to me. Please go ahead.\n\nThanks',
    },
    { tone: 'Formal', subject: 'Approval of the budget', body: 'Dear Maya,\n\nI approve the budget as submitted.' },
  ],
  pick: 0,
  who: { name: 'Maya', email: 'maya@example.com' },
};

function Notes() {
  return (
    <Sheet>
      {WIDTHS.map((w) => (
        <Cell key={w} label={`Note, ${w}px`} width={w}>
          <NoteCard text={TEXT} />
        </Cell>
      ))}
      <Cell label="Note with title and footer, 380px" width={380}>
        <NoteCard
          title="From Priya"
          text="Short note."
          footer={<div className="mt-2 text-xs text-ink-3">footer slot</div>}
        />
      </Cell>
    </Sheet>
  );
}
export const Note: Story = { render: () => <Notes /> };
export const NoteDark: Story = { render: () => <Notes />, globals: { theme: 'dark' } };

function Results() {
  return (
    <Sheet>
      {[400, 520].map((w) => (
        <div key={w} className="flex flex-col gap-6" style={{ width: w }}>
          <ResultCard
            kind="options"
            data={{
              text: 'Reply to Maya',
              options: ['Yes, Thursday works', 'Can we do Friday?', 'Let me check', 'Not this week'],
            }}
            actions={noop}
          />
          <ResultCard
            kind="email"
            data={email}
            actions={noop}
            footer={<div className="text-right text-xs text-ink-3">send row slot</div>}
          />
          <ResultCard
            kind="plan"
            data={{
              text: 'plan the offsite',
              now: 's2',
              steps: [
                { id: 's1', text: 'Pick dates', done: true },
                { id: 's2', text: 'Book the venue', done: false, jody: true },
                { id: 's3', text: 'Send invites', done: false },
              ],
            }}
            actions={noop}
          />
          <ResultCard
            kind="schedule"
            data={{
              text: 'Plan review',
              who: { name: 'Maya' },
              slots: [
                { at: 1, label: 'Thu 10:00' },
                { at: 2, label: 'Fri 14:30' },
              ],
              pick: 0,
            }}
            actions={noop}
            footer={<div className="text-right text-xs text-ink-3">send row slot</div>}
          />
          <ResultCard
            kind="summary"
            data={{ text: '3 points', lines: ['Budget approved', 'Launch moved to March', 'Hiring on hold'] }}
            actions={noop}
          />
          <ResultCard
            kind="answer"
            data={{ text: 'Who owns billing?', answer: 'Finance owns billing; Maya Lin is the contact.' }}
            actions={noop}
          />
          <ResultCard
            kind="delegate"
            data={{
              text: 'Update the pricing page',
              verdict: 'Good to hand off',
              reasons: ['Clear outcome and owner'],
              outcome: 'Pricing page updated',
              deadlines: ['Today', 'This week'],
              deadline: 'This week',
              owner: TEAM[0],
              team: TEAM,
              sendAs: 'me',
            }}
            actions={noop}
          />
          <ResultCard kind="email" state="loading" actions={noop} />
          <ResultCard
            kind="email"
            state="question"
            data={{ question: 'Who should it go to?', chips: ['Maya', 'Tomas'], q: 'who' }}
            actions={noop}
          />
          <ResultCard
            kind="email"
            state="done"
            summary="Sent the budget email to Maya"
            updated={Date.UTC(2026, 0, 15, 17, 41)}
            timeZone={FIXED_TIME_ZONE}
            actions={noop}
          />
        </div>
      ))}
    </Sheet>
  );
}
export const Result: Story = { render: () => <Results /> };
export const ResultDark: Story = { render: () => <Results />, globals: { theme: 'dark' } };

function Links() {
  const preview = {
    title: 'Quarterly planning notes',
    description: 'What the team agreed for the next three months.',
    site: 'example.org',
  };
  return (
    <Sheet>
      {WIDTHS.map((w) => (
        <div key={w} className="flex flex-col gap-5" style={{ width: w }}>
          <LinkCard url="https://example.org/plan" title="Quarterly planning notes" />
          <LinkCard editing />
          <LinkCard url="https://example.org/plan" preview={preview} />
          <LinkCard url="https://example.org/plan" loading />
          <LinkCard url="https://example.org/plan" preview={preview} view="compact" />
        </div>
      ))}
    </Sheet>
  );
}
export const Link: Story = { render: () => <Links /> };
export const LinkDark: Story = { render: () => <Links />, globals: { theme: 'dark' } };

function Images() {
  const img = imageSample();
  return (
    <Sheet>
      {WIDTHS.map((w) => (
        <div key={w} className="flex flex-col gap-5" style={{ width: w }}>
          <ImageCard src={img.src} label={img.label} />
          <ImageCard loading label="Loading" />
          <ImageCard error="Could not load the picture" />
          <VoiceCard duration="0:42" text="Remind me to send the revised budget to finance." />
        </div>
      ))}
    </Sheet>
  );
}
export const ImageAndVoice: Story = { render: () => <Images /> };
export const ImageAndVoiceDark: Story = { render: () => <Images />, globals: { theme: 'dark' } };

function Thumbs() {
  const d = pagethumbSample(2);
  return (
    <Sheet>
      {[280, 380].map((w) => (
        <div key={w} className="flex flex-col gap-5" style={{ width: w }}>
          <PageThumbCard title={d.title!} items={d.items} width={w - 18} onOpen={() => {}} />
          <PageThumbCard title="Company page" status="loading" width={w - 18} />
          <PageThumbCard title="Company page" items={[]} width={w - 18} />
          <PageThumbCard title="Company page" status="error" width={w - 18} />
        </div>
      ))}
    </Sheet>
  );
}
export const PageThumb: Story = { render: () => <Thumbs /> };
export const PageThumbDark: Story = { render: () => <Thumbs />, globals: { theme: 'dark' } };

export const OptionsChoose: Story = {
  render: () => (
    <ResultCard kind="options" data={{ text: 'Reply to Maya', options: ['A', 'B', 'C', 'D'] }} actions={noop} />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /Option 3/ }));
    await expect(noop.choose).toHaveBeenCalledWith(2);
  },
};
