// One story per kind of view. Each shows the display in a card in every state: at its default size, narrow, wide, with
// edge data (long text, zeros and negatives, missing values, fifty rows), loading, empty and error.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import {
  EXEC_KIND_SIZE,
  EXEC_VIEW_KINDS,
  ExecCard,
  count,
  days,
  execViewSize,
  money,
  percent,
  say,
  type ExecView,
  type ExecViewKind,
} from 'jody-kit/exec';
import { dayNow, execOwner, execSources, sampleView } from 'jody-kit/fixtures/exec';
import { Canvas, Caption, TZ, overflowOffenders, viewSpec } from './_shared';

const meta = {
  title: 'Widgets/Exec/Displays',
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'The fourteen displays, one per kind of the view-model union. A display lays itself out by the width of its card (container queries), never by the window.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const NOW = dayNow('thu');
const TITLES: Record<ExecViewKind, string> = {
  stat: 'Stat',
  target: 'Target',
  ranked: 'Ranked',
  promises: 'Promises',
  people: 'People',
  timeline: 'Timeline',
  funnel: 'Funnel',
  stacked: 'Stacked',
  heat: 'Heat',
  series: 'Series',
  table: 'Table',
  thumbs: 'Thumbnails',
  agenda: 'Agenda',
  split: 'Split',
};

function Cell({
  kind,
  label,
  form = 'normal',
  state,
  w,
  h,
  attention,
}: {
  kind: ExecViewKind;
  label: string;
  form?: 'normal' | 'edge';
  state?: 'loading' | 'empty' | 'error';
  w?: number;
  h?: number;
  attention?: 'watch' | 'act';
}) {
  const size = EXEC_KIND_SIZE[kind];
  const spec = { ...viewSpec(kind, TITLES[kind]), attention: () => attention ?? ('calm' as const) };
  return (
    <div data-testid={`${kind}-${label.replace(/\W+/g, '-').toLowerCase()}`}>
      <Caption>{label}</Caption>
      <div style={{ width: w ?? size.w, height: h ?? size.h }}>
        <ExecCard
          spec={spec}
          label={`${TITLES[kind]}, ${label}`}
          data={state ? undefined : sampleView(kind, form)}
          state={state ?? 'ready'}
          owner={execOwner('cfo.runway')}
          sources={execSources('cfo.runway')}
          asOf={state ? undefined : NOW - 240_000}
          now={NOW}
          timeZone={TZ}
          onRetry={state === 'error' ? () => {} : undefined}
        />
      </div>
    </div>
  );
}

function States({ kind }: { kind: ExecViewKind }) {
  const size = EXEC_KIND_SIZE[kind];
  return (
    <Canvas>
      <div className="flex flex-wrap items-start gap-6" style={{ width: 1500 }}>
        <Cell kind={kind} label="Default size" />
        <Cell kind={kind} label="Narrow" w={size.min.w} h={Math.max(size.h, 300)} />
        <Cell kind={kind} label="Wide" w={560} />
        <Cell kind={kind} label="Asks for attention" attention="act" />
        <Cell kind={kind} label="Edge data" form="edge" h={Math.max(size.h, 360)} />
        <Cell kind={kind} label="Edge data, narrow" form="edge" w={size.min.w} h={Math.max(size.h, 360)} />
        <Cell kind={kind} label="Loading" state="loading" />
        <Cell kind={kind} label="Empty" state="empty" />
        <Cell kind={kind} label="Error" state="error" />
      </div>
    </Canvas>
  );
}

const story = (kind: ExecViewKind, theme?: 'dark'): Story => ({
  render: () => <States kind={kind} />,
  ...(theme ? { globals: { theme } } : {}),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    // six ready cards draw this kind, and the three states are the frame's own
    await expect(
      canvasElement.querySelectorAll(
        `[data-jk="exec-view"][data-kind="${kind}"]:not([data-jk="exec-view"] [data-jk="exec-view"])`,
      ),
    ).toHaveLength(6);
    await expect(c.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    await expect(canvasElement.querySelector(`[data-jk="exec-skeleton"][data-kind="${kind}"]`)).not.toBeNull();
    await expect(c.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    await expect(c.getByText(/will appear here once its source is connected/)).toBeInTheDocument();
  },
});

export const Stat = story('stat');
export const Target = story('target');
export const Ranked = story('ranked');
export const Promises = story('promises');
export const People = story('people');
export const Timeline = story('timeline');
export const Funnel = story('funnel');
export const Stacked = story('stacked');
export const Heat = story('heat');
export const Series = story('series');
export const Table = story('table');
export const Thumbs = story('thumbs');
export const Agenda = story('agenda');
export const Split = story('split');

/** Every kind at its default size, in the dark theme. */
export const AllDark: Story = {
  globals: { theme: 'dark' },
  render: () => (
    <Canvas>
      <div className="flex flex-wrap items-start gap-6" style={{ width: 1700 }}>
        {EXEC_VIEW_KINDS.map((kind) => (
          <Cell
            key={kind}
            kind={kind}
            label={TITLES[kind]}
            attention={kind === 'stat' ? 'watch' : kind === 'ranked' ? 'act' : undefined}
          />
        ))}
      </div>
    </Canvas>
  ),
};

/** Every kind with edge data, in the dark theme. */
export const EdgeDark: Story = {
  globals: { theme: 'dark' },
  render: () => (
    <Canvas>
      <div className="flex flex-wrap items-start gap-6" style={{ width: 1700 }}>
        {EXEC_VIEW_KINDS.map((kind) => (
          <Cell key={kind} kind={kind} label={TITLES[kind]} form="edge" h={Math.max(EXEC_KIND_SIZE[kind].h, 360)} />
        ))}
      </div>
    </Canvas>
  ),
};

/** An agenda of `n` items, each with a second line, spread over three days. */
function agendaOf(n: number): ExecView {
  const blocks = [0, 1, 2]
    .map((b) => ({
      id: `d${b}`,
      at: NOW + b * 86_400_000,
      today: b === 0,
      items: Array.from({ length: n }, (_, i) => i)
        .filter((i) => i % 3 === b)
        .map((i) => ({
          id: `i${i}`,
          title: `Review the launch plan, item ${i + 1}`,
          sub: say`Due in ${days(i + 1)}, with the design team`,
          tone: i % 2 ? ('warn' as const) : ('neutral' as const),
        })),
    }))
    .filter((b) => b.items.length);
  return { kind: 'agenda', blocks };
}

/**
 * The agenda's size estimate against the real layout: 1, 5 and 12 items, each with a second line, in a card sized by
 * `execViewSize` (without the height cap, so a tall agenda is held to the estimate too). Nothing may be cut off.
 */
export const AgendaSizes: Story = {
  render: () => (
    <Canvas>
      <div className="flex items-start gap-6">
        {[1, 5, 12].map((n) => {
          const view = agendaOf(n);
          const size = execViewSize(view, { maxHeight: Infinity });
          const spec = viewSpec('agenda', `Agenda of ${n}`);
          return (
            <div key={n} data-testid={`agenda-${n}`} style={{ width: size.w, height: size.h }}>
              <ExecCard
                spec={spec}
                label={`Agenda of ${n}`}
                data={view}
                state="ready"
                owner={execOwner('cfo.runway')}
                sources={execSources('cfo.runway')}
                asOf={NOW - 240_000}
                now={NOW}
                timeZone={TZ}
              />
            </div>
          );
        })}
      </div>
    </Canvas>
  ),
  play: async ({ canvasElement }) => {
    await expect(overflowOffenders(canvasElement)).toEqual([]);
    // and the estimate is not lavish: a card above its smallest height has under 40px to spare
    for (const n of [1, 5, 12]) {
      const body = canvasElement.querySelector(`[data-testid="agenda-${n}"] [data-jk-part="body"]`) as HTMLElement;
      const list = body.querySelector('[data-jk="exec-agenda"]') as HTMLElement;
      // a card at its kind's smallest height has room to spare by design
      if (execViewSize(agendaOf(n), { maxHeight: Infinity }).h <= EXEC_KIND_SIZE.agenda.min.h) continue;
      await expect(body.clientHeight - list.offsetHeight).toBeLessThan(40);
    }
  },
};

const OPTION_VIEWS: Array<{ label: string; view: ExecView; w?: number }> = [
  {
    label: 'Heat: close values, its own range, values in cells',
    view: {
      kind: 'heat',
      scale: 'sequential',
      columns: 10,
      cells: [4, 5, 4, 5, 5, 6, 5, 6, 7, 8].map((value, i) => ({ at: NOW - (9 - i) * 86_400_000, value })),
      caption: say`${count(8)} waiting now, the most in two weeks.`,
    },
  },
  {
    label: 'Heat: a cell in its own unit',
    view: {
      kind: 'heat',
      scale: 'status',
      columns: 3,
      cols: ['Usage', 'Cases', 'Promises'],
      rows: ['Halcyon Press', 'Orchard Labs'],
      cells: [
        { label: 'Halcyon Press, usage', value: 3, text: say`${percent(-23)}`, tone: 'crit' },
        { label: 'Halcyon Press, cases', value: 2, tone: 'warn' },
        { label: 'Halcyon Press, promises', value: 1, tone: 'crit' },
        { label: 'Orchard Labs, usage', value: null },
        { label: 'Orchard Labs, cases', value: 1, tone: 'warn' },
        { label: 'Orchard Labs, promises', value: null },
      ],
    },
  },
  {
    label: 'Series: fitted axis, partial last week',
    view: {
      kind: 'series',
      unit: 'count',
      yDomain: 'fit',
      x: [7, 6, 5, 4, 3, 2, 1, 0].map((k) => NOW - k * 7 * 86_400_000),
      series: [
        { label: 'Weekly active users', values: [4120, 4150, 4190, 4170, 4230, 4260, 4240, 3880], partial: true },
      ],
    },
  },
  {
    label: 'Table: narrow, the low-priority columns left out',
    w: 300,
    view: {
      kind: 'table',
      columns: [
        { label: 'Deal' },
        { label: 'Owner', priority: 3 },
        { label: 'Value', align: 'end' },
        { label: 'Stage', priority: 2 },
      ],
      rows: [
        ['Harborline Freight', 'Mariana', money(186_000), { text: 'Negotiation', tone: 'warn' }],
        ['Quarry Bend Foods', 'Tomasz', money(96_000), 'Proposal'],
      ],
    },
  },
  {
    label: 'Thumbs: hero',
    view: {
      kind: 'thumbs',
      layout: 'hero',
      items: [
        {
          id: 'a',
          title: 'Brand refresh: wordmark',
          meta: 'Waiting on the chief executive',
          badge: { label: say`${days(5)}`, tone: 'crit' },
        },
        { id: 'b', title: 'Pricing page', badge: { label: say`${days(2)}` } },
        { id: 'c', title: 'Careers page', badge: { label: 'Today' } },
      ],
    },
  },
  {
    label: 'Ranked: nothing is the answer',
    view: { kind: 'ranked', rows: [], summary: 'Nothing is late or at risk.' },
  },
];

/** The options added after the persona cards (JK-74 to JK-76), each in a card sized to fit. */
export const Options: Story = {
  render: () => (
    <Canvas>
      <div className="flex flex-wrap items-start gap-6" style={{ width: 1400 }}>
        {OPTION_VIEWS.map(({ label, view, w }) => {
          const size = execViewSize(view, { width: w });
          return (
            <div key={label}>
              <Caption>{label}</Caption>
              <div style={{ width: size.w, height: size.h }}>
                <ExecCard
                  spec={viewSpec(view.kind, label)}
                  label={label}
                  data={view}
                  state="ready"
                  owner={execOwner('cfo.runway')}
                  sources={execSources('cfo.runway')}
                  asOf={NOW - 240_000}
                  now={NOW}
                  timeZone={TZ}
                />
              </div>
            </div>
          );
        })}
      </div>
    </Canvas>
  ),
  play: async ({ canvasElement }) => {
    await expect(overflowOffenders(canvasElement)).toEqual([]);
    // the narrow table left its owner column out rather than clip it
    const narrow = canvasElement.querySelector('[aria-label^="Table: narrow"] [data-jk="exec-table"]') as HTMLElement;
    await expect(narrow.dataset.hiddenColumns).toBeDefined();
    await expect(within(narrow).queryByText('Owner')).toBeNull();
    await expect(within(narrow).getByText('Deal')).toBeInTheDocument();
  },
};
export const OptionsDark: Story = { ...Options, globals: { theme: 'dark' } };
