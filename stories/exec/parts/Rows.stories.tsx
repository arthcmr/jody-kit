// RankedRow, PromiseRow and PersonPulseRow: the three rows the list displays are made of.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { PersonPulseRow, PromiseRow, RankedRow } from 'jody-kit/exec';
import { execOf, reportsOf } from 'jody-kit/fixtures/exec';

const LONG =
  'A name that goes on well past the width of any card, to prove that it truncates with a tooltip and never spills';
const cro = execOf('cro');
const cto = execOf('cto');
const people = reportsOf('cfo');

const meta = {
  title: 'Widgets/Exec/Parts/Rows',
  decorators: [
    (S) => (
      <div className="jk-exec-view w-[360px] rounded-[16px] border border-pline bg-panel p-4">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component: 'The rows of the ranked, promises and people displays. Each is an `li`: put them in a list.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const Ranked_ = () => (
  <ul className="m-0 list-none p-0" aria-label="Spend against normal">
    <RankedRow
      label="AI inference"
      sub="2.2x its usual $43.4K"
      value="$92.3K"
      share={1}
      mark={0.45}
      markLabel="Usual"
      tone="crit"
      status="Above normal"
    />
    <RankedRow
      label="Paid marketing"
      sub="Usual by now: $53.2K"
      value="$54.8K"
      share={0.59}
      mark={0.57}
      markLabel="Usual"
    />
    <RankedRow
      label="Halcyon Press"
      sub="60 d late, 1 invoice"
      value="$64K"
      share={0.7}
      tone="warn"
      who={{ name: people[3]!.name }}
    />
    <RankedRow label="Travel" value="$15.7K" />
  </ul>
);
const Promises_ = () => (
  <ul className="m-0 list-none p-0" aria-label="Promises that move cash">
    <PromiseRow
      text="Close the Harborline Freight deal by Friday"
      owner={cro}
      due="Fri, Jan 16"
      status="at-risk"
      stake="$186K"
      stakeLabel="15% of plan"
      to="Harborline Freight"
    />
    <PromiseRow text="Send the board the January forecast" owner={execOf('cfo')} due="Wed, Jan 14" status="late" />
    <PromiseRow text="Collect the overdue invoice" owner={people[3]!} due="Thu, Jan 15" status="kept" stake="$64K" />
    <PromiseRow text="Agree the pilot start date" owner={cto} due={null} status="open" />
  </ul>
);
const People_ = () => (
  <ul className="m-0 list-none p-0" aria-label="Direct reports">
    <PersonPulseRow
      who={cro}
      chips={[{ label: '1 at risk', tone: 'warn' }, { label: '3 open' }]}
      last="3 d ago"
      value="$186K"
      tone="warn"
      toneLabel="Needs a look"
    />
    <PersonPulseRow
      who={cto}
      chips={[{ label: '2 late', tone: 'crit' }]}
      last="21 d ago"
      tone="crit"
      toneLabel="Off track"
    />
    <PersonPulseRow who={execOf('cmo')} chips={[{ label: '4 open' }]} last="today" tone="good" toneLabel="On track" />
    <PersonPulseRow who={execOf('people')} note="No 1:1 in four weeks" />
  </ul>
);

export const Ranked: Story = {
  render: () => <Ranked_ />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getAllByRole('listitem')).toHaveLength(4);
    await expect(c.getByText('Above normal')).toBeInTheDocument();
  },
};
export const RankedDark: Story = { render: () => <Ranked_ />, globals: { theme: 'dark' } };
export const Promises: Story = {
  render: () => <Promises_ />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('At risk')).toBeInTheDocument();
    await expect(c.getByText('15% of plan')).toBeInTheDocument();
  },
};
export const PromisesDark: Story = { render: () => <Promises_ />, globals: { theme: 'dark' } };
export const People: Story = {
  render: () => <People_ />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('img', { name: 'Off track' })).toBeInTheDocument();
  },
};
export const PeopleDark: Story = { render: () => <People_ />, globals: { theme: 'dark' } };
/** Long text everywhere, zero and negative values, in a narrow card. */
export const Edge: Story = {
  decorators: [
    (S) => (
      <div className="w-[230px]">
        <S />
      </div>
    ),
  ],
  render: () => (
    <ul className="m-0 list-none p-0" aria-label="Edge rows">
      <RankedRow
        label={LONG}
        sub={LONG}
        value="-$1.25M"
        share={0}
        mark={1}
        tone="crit"
        status="A very long status"
        who={{ name: LONG }}
      />
      <PromiseRow text={LONG} owner={{ name: LONG }} due={null} status="late" stake="$0" stakeLabel={LONG} to={LONG} />
      <PersonPulseRow
        who={{ name: LONG, role: LONG }}
        chips={[{ label: LONG, tone: 'crit' }, { label: 'Second' }, { label: 'Third' }]}
        last="999 d ago"
        value="-$9"
        tone="crit"
        toneLabel="Off track"
      />
    </ul>
  ),
};
