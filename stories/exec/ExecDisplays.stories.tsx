// One story per kind of view. Each shows the display in a card in every state: at its default size, narrow, wide, with
// edge data (long text, zeros and negatives, missing values, fifty rows), loading, empty and error.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { EXEC_KIND_SIZE, EXEC_VIEW_KINDS, ExecCard, type ExecViewKind } from 'jody-kit/exec';
import { dayNow, execOwner, execSources, sampleView } from 'jody-kit/fixtures/exec';
import { Canvas, Caption, TZ, viewSpec } from './_shared';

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
