// Page "Components": the rows, parts, charts and the card shell the executive cards are made of, and one specimen of
// each of the fourteen displays drawn by `ExecDisplay` alone (no card), at the width `execViewSize` gives its kind.
import { DAY } from 'jody-kit/fixtures';
import {
  EXEC_KIND_SIZE,
  EXEC_LABELS,
  EXEC_VIEW_KINDS,
  ExecDisplay,
  PersonPulseRow,
  PromiseRow,
  ProvenanceRow,
  RankedRow,
  SourceCard,
  ThumbGrid,
  execSourceSize,
  execViewSize,
  type ExecViewKind,
} from 'jody-kit/exec';
import { AttentionPill, CardFrame, DeltaChip, Funnel, HeatStrip, StatusTimeline } from 'jody-kit/widgets';
import { KpiTile, Sparkline } from 'jody-kit/charts';
import {
  EXEC_CONNECTORS,
  EXEC_WORLD,
  SOURCE_CATEGORY_LABELS,
  dayNow,
  execAsOf,
  execOf,
  execSources,
  reportsOf,
  sampleView,
  whoOf,
} from 'jody-kit/fixtures/exec';
import { TZ } from '../exec/_shared';
import { FigGroup, FigSet, type FigVariant } from './_fig';

const PAGE = 'Components' as const;
const NOW = dayNow('thu');
type Tone = 'good' | 'warn' | 'crit' | 'neutral';
const TONES: readonly Tone[] = ['neutral', 'good', 'warn', 'crit'];
const TONE_NAME: Record<Tone, string> = { neutral: 'Neutral', good: 'Good', warn: 'Warn', crit: 'Crit' };
const ROW_W = 360;


function RowSets() {
  const cfo = whoOf(execOf('cfo').id);
  const cro = whoOf(execOf('cro').id);
  const report = reportsOf('cfo')[1]!;
  const sources = execSources('cfo.runway');
  const asOf = execAsOf('cfo.runway', 'thu');
  const prov: FigVariant[] = (
    [
      ['Narrow', 180],
      ['Regular', 340],
      ['Wide', 440],
    ] as const
  ).flatMap(([w, px]) =>
    (['With', 'Without'] as const).map((role) => ({
      props: { Width: w, Role: role },
      width: px,
      node: (
        <ProvenanceRow
          owner={role === 'With' ? cfo : { name: cfo.name }}
          sources={sources}
          asOf={asOf}
          now={NOW}
          timeZone={TZ}
          labels={EXEC_LABELS.provenance}
        />
      ),
    })),
  );
  const rankedKinds = ['Plain', 'With bar', 'With mark', 'With person', 'With status'] as const;
  const ranked: FigVariant[] = rankedKinds.flatMap((k) =>
    TONES.map((t) => ({
      props: { Kind: k, Tone: TONE_NAME[t] },
      width: ROW_W,
      // a row is an `li`: the specimen is the item itself; the wrapper turns off its list marker
      node: (
        <RankedRow
          label={k === 'With person' ? 'Halcyon Press' : 'AI inference'}
          sub={k === 'With person' ? '60 d late, 1 invoice' : '2.2x its usual $43.4K'}
          value="$92.3K"
          tone={t}
          share={k === 'With bar' || k === 'With mark' ? 0.72 : undefined}
          mark={k === 'With mark' ? 0.45 : undefined}
          markLabel={k === 'With mark' ? 'Usual' : undefined}
          who={k === 'With person' ? { name: report.name } : undefined}
          status={k === 'With status' ? (t === 'crit' ? 'Above normal' : t === 'warn' ? 'Watch' : t === 'good' ? 'Ahead' : 'Usual') : undefined}
        />
      ),
    })),
  );
  const statuses = [
    ['Open', 'open'],
    ['Kept', 'kept'],
    ['At risk', 'at-risk'],
    ['Late', 'late'],
  ] as const;
  const promise = (status: (typeof statuses)[number][1], stake: boolean, to: boolean) => (
    <PromiseRow
      text="Close the Harborline Freight deal by Friday"
      owner={cro}
      due="Fri, Jan 16"
      status={status}
      stake={stake ? '$186K' : undefined}
      stakeLabel={stake ? '15% of plan' : undefined}
      to={to ? 'Harborline Freight' : undefined}
    />
  );
  const promises: FigVariant[] = [
    ...statuses.map(([name, s]) => ({
      props: { Status: name, Stake: 'No', Recipient: 'No' },
      width: ROW_W,
      node: promise(s, false, false),
    })),
    { props: { Status: 'At risk', Stake: 'Yes', Recipient: 'No' }, width: ROW_W, node: promise('at-risk', true, false) },
    { props: { Status: 'At risk', Stake: 'No', Recipient: 'Yes' }, width: ROW_W, node: promise('at-risk', false, true) },
    { props: { Status: 'At risk', Stake: 'Yes', Recipient: 'Yes' }, width: ROW_W, node: promise('at-risk', true, true) },
  ];
  const cto = whoOf(execOf('cto').id);
  const pulses: FigVariant[] = [
    {
      props: { Chips: 'One neutral', Tone: 'None', Value: 'No', Note: 'No' },
      node: <PersonPulseRow who={cto} chips={[{ label: '4 open' }]} last="today" />,
    },
    {
      props: { Chips: 'Warn and neutral', Tone: 'Warn', Value: 'Yes', Note: 'No' },
      node: (
        <PersonPulseRow
          who={cro}
          chips={[{ label: '1 at risk', tone: 'warn' }, { label: '3 open' }]}
          last="3 d ago"
          value="$186K"
          tone="warn"
          toneLabel="Needs a look"
        />
      ),
    },
    {
      props: { Chips: 'One crit', Tone: 'Crit', Value: 'No', Note: 'No' },
      node: (
        <PersonPulseRow
          who={cto}
          chips={[{ label: '2 late', tone: 'crit' }]}
          last="21 d ago"
          tone="crit"
          toneLabel="Off track"
        />
      ),
    },
    {
      props: { Chips: 'One good', Tone: 'Good', Value: 'No', Note: 'No' },
      node: (
        <PersonPulseRow
          who={whoOf(execOf('cmo').id)}
          chips={[{ label: '2 kept', tone: 'good' }]}
          last="today"
          tone="good"
          toneLabel="On track"
        />
      ),
    },
    {
      props: { Chips: 'None', Tone: 'None', Value: 'No', Note: 'Yes' },
      node: <PersonPulseRow who={whoOf(execOf('people').id)} note="No 1:1 in four weeks" />,
    },
    {
      props: { Chips: 'None', Tone: 'None', Value: 'Yes', Note: 'Yes' },
      node: <PersonPulseRow who={whoOf(execOf('cpo').id)} note="Owns 3 promises this week" value="$64K" />,
    },
  ];
  return (
    <FigGroup title="Rows">
      <FigSet
        name="ProvenanceRow"
        page={PAGE}
        group="Rows"
        desc="The quiet last line of a card: who owns the number, the source tiles and when it was read. On a narrow card the role goes first, then the time shortens."
        variants={prov}
      />
      <FigSet
        name="RankedRow"
        page={PAGE}
        group="Rows"
        desc="A row of a ranked list: a label over a muted line and a value, with an optional bar and reference tick, person or status word. The tone colours the value, bar and word."
        variants={ranked}
      />
      <FigSet
        name="PromiseRow"
        page={PAGE}
        group="Rows"
        desc="Who promised what, by when, where it stands and, when known, what it moves and who waits on it."
        variants={promises}
      />
      <FigSet
        name="PersonPulseRow"
        page={PAGE}
        group="Rows"
        desc="A person with a few chips, a last-contact age and an optional value or note: the row of a how-is-each-report-doing list."
        variants={pulses.map((p) => ({ ...p, width: 400 }))}
      />
    </FigGroup>
  );
}

function PartSets() {
  const designers = reportsOf('design');
  const thumb = (tone?: Tone) => (
    <ThumbGrid
      label="Thumbnail"
      items={[
        {
          id: 't',
          title: 'Pricing page',
          meta: designers[0]!.name,
          badge: tone ? (tone === 'crit' ? '12 d' : tone === 'warn' ? '7 d' : '4 d') : undefined,
          tone,
        },
      ]}
    />
  );
  const thumbs: FigVariant[] = [
    { props: { Badge: 'None' }, width: 128, node: thumb() },
    ...TONES.map((t) => ({ props: { Badge: TONE_NAME[t] }, width: 128, node: thumb(t) })),
  ];
  const conn = EXEC_CONNECTORS[0]!;
  const feedsOne = ['Runway'];
  const feedsMany = ['Runway', 'Unusual spend', 'Receivables', 'Promise impact'];
  const source = (feeds: string[]) => {
    const s = execSourceSize(feeds);
    return {
      width: s.w,
      height: s.h,
      node: (
        <SourceCard
          name={conn.name}
          category={SOURCE_CATEGORY_LABELS[conn.category]}
          monogram={conn.monogram}
          status="Mock"
          feeds={feeds}
        />
      ),
    };
  };
  const stages = [
    { label: 'Visitors', value: 48_200, previous: 45_100 },
    { label: 'Leads', value: 2_310, previous: 2_480 },
    { label: 'Opportunities', value: 164, previous: 151 },
    { label: 'Customers', value: 21, previous: 23 },
  ];
  const days = Array.from({ length: 14 }, (_, i) => ({
    label: `Jan ${i + 1}`,
    value: i === 9 ? 52_000 : 2600 + ((i * 739) % 900),
  }));
  const statusDays = days.map((d, i) => ({
    label: d.label,
    value: d.value,
    tone: (i === 9 ? 'crit' : i % 5 === 3 ? 'warn' : 'good') as Tone,
  }));
  const start = NOW - 24 * DAY;
  const projects = EXEC_WORLD.projects.slice(0, 4);
  const lanes = (mode: 'Bars' | 'Points' | 'Mixed') =>
    projects.map((p, i) => {
      const tone = (['crit', 'good', 'warn', 'good'] as const)[i]!;
      const word = ['late', 'on track', 'at risk', 'on track'][i];
      const bar = { start: Math.max(p.start, start), end: p.end, tone, progress: p.progress, label: word };
      const point = { start: p.end, end: p.end, tone, label: word };
      return {
        id: p.id,
        label: p.name,
        sub: `${Math.round(p.progress * 100)}% done`,
        bars: mode === 'Bars' ? [bar] : mode === 'Points' ? [point] : i % 2 ? [point] : [bar],
      };
    });
  const timeline = (mode: 'Bars' | 'Points' | 'Mixed') => (
    <StatusTimeline
      label="Quarter deliveries"
      lanes={lanes(mode)}
      start={start}
      end={NOW + 60 * DAY}
      today={mode === 'Mixed' ? NOW : undefined}
      timeZone={TZ}
    />
  );
  return (
    <FigGroup title="Parts">
      <FigSet
        name="ThumbTile"
        page={PAGE}
        group="Parts"
        desc="A thumbnail with a caption and an optional age badge, tinted by how long it has waited. Without an image it is a neutral placeholder the host fills."
        variants={thumbs}
      />
      <FigSet
        name="SourceCard"
        page={PAGE}
        group="Parts"
        desc="A connector as a small board card: the monogram tile with its logo slot, name, category, status and the cards it feeds."
        variants={[
          { props: { Feeds: 'One' }, ...source(feedsOne) },
          { props: { Feeds: 'Several' }, ...source(feedsMany) },
        ]}
      />
      <FigSet
        name="Funnel"
        page={PAGE}
        group="Parts"
        desc="Stages with the share that continued between them and each stage's change against the earlier period."
        variants={[
          { props: { Width: 'Regular' }, width: 308, node: <Funnel label="Weekly funnel" stages={stages} /> },
          { props: { Width: 'Narrow' }, width: 208, node: <Funnel label="Weekly funnel" stages={stages} /> },
        ]}
      />
      <FigSet
        name="HeatStrip"
        page={PAGE}
        group="Parts"
        desc="Cells coloured by value on the sequential ramp, or by status. A strip of days, or a small grid with row and column names."
        variants={[
          {
            props: { Kind: 'Strip sequential' },
            width: 348,
            node: <HeatStrip label="Spend by day" cells={days} unit="money" />,
          },
          {
            props: { Kind: 'Strip status' },
            width: 348,
            node: <HeatStrip label="Days on plan" cells={statusDays} scale="status" unit="money" />,
          },
          {
            props: { Kind: 'Grid with labels' },
            width: 348,
            node: (
              <HeatStrip
                label="Overdue by customer and age"
                scale="status"
                showValues
                unit="money"
                columns={3}
                colLabels={['Under 30 days', '30 to 59 days', '60 days or more']}
                rowLabels={EXEC_WORLD.customers.slice(0, 3).map((c) => c.name)}
                cells={[
                  { label: 'Under 30 days', value: null },
                  { label: '30 to 59 days', value: null },
                  { label: '60 days or more', value: 64_000, tone: 'crit' },
                  { label: 'Under 30 days', value: 16_000 },
                  { label: '30 to 59 days', value: 38_000, tone: 'warn' },
                  { label: '60 days or more', value: null },
                  { label: 'Under 30 days', value: 27_000, tone: 'good' },
                  { label: '30 to 59 days', value: null },
                  { label: '60 days or more', value: null },
                ]}
              />
            ),
          },
        ]}
      />
      <FigSet
        name="StatusTimeline"
        page={PAGE}
        group="Parts"
        desc="Bars and due dates on a date axis, one lane per thing, coloured by status, with an optional today line."
        variants={(['Bars', 'Points', 'Mixed'] as const).map((m) => ({
          props: { Kind: m === 'Mixed' ? 'Mixed with today' : m },
          width: 388,
          node: timeline(m),
        }))}
      />
    </FigGroup>
  );
}

function FigureSets() {
  const spark = [62, 64, 61, 70, 74, 73, 79, 84, 83, 91];
  const kpi = (size: 'lg' | 'xl', delta: boolean) => (
    <KpiTile
      variant="plain"
      size={size}
      label="Booked this month"
      value={1_204_300}
      unit="money"
      currency="$"
      delta={
        delta ? <DeltaChip value={8.4} unit="percent" goodWhen="up" label="vs last month" /> : false
      }
    />
  );
  return (
    <FigGroup title="Figures">
      <FigSet
        name="KpiTile"
        page={PAGE}
        group="Figures"
        desc="A headline number with its label and, when there is one, its change. XL is the headline of a stat card."
        variants={(['lg', 'xl'] as const).flatMap((s) =>
          [true, false].map((d) => ({
            props: { Size: s.toUpperCase(), Delta: d ? 'With' : 'Without' },
            width: 288,
            node: kpi(s, d),
          })),
        )}
      />
      <FigSet
        name="Sparkline"
        page={PAGE}
        group="Figures"
        desc="A small trend line under a headline number, spanning the card body."
        variants={[
          { props: { Trend: 'Rising' }, node: <Sparkline values={spark} width={288} height={40} className="block" /> },
          {
            props: { Trend: 'Falling' },
            node: <Sparkline values={[...spark].reverse()} width={288} height={40} className="block" />,
          },
        ]}
      />
    </FigGroup>
  );
}

function ShellSets() {
  const states = ['ready', 'loading', 'empty', 'error'] as const;
  const levels = ['calm', 'watch', 'act'] as const;
  const shell = (attention: (typeof levels)[number], state: (typeof states)[number]) => (
    <CardFrame variant="tile" label={`Card title, ${attention}, ${state}`} attention={attention}>
      <CardFrame.Header
        title="Card title"
        subtitle="What this take shows"
        meta="The question the card answers"
        actions={
          attention === 'calm' ? undefined : (
            <AttentionPill level={attention}>{EXEC_LABELS.attention[attention]}</AttentionPill>
          )
        }
      />
      <CardFrame.Body
        state={state}
        fade={false}
        labels={{
          loading: EXEC_LABELS.loading,
          empty: 'What this card shows will appear here once its source is connected.',
          error: EXEC_LABELS.error('Card title'),
          retry: EXEC_LABELS.retry,
        }}
        onRetry={state === 'error' ? () => {} : undefined}
      >
        <p className="m-0 text-[13px] text-[color:var(--mute)]">The view goes here.</p>
      </CardFrame.Body>
      <CardFrame.Footer className="!py-2">
        <ProvenanceRow
          owner={whoOf(execOf('cfo').id)}
          sources={execSources('cfo.runway')}
          asOf={execAsOf('cfo.runway', 'thu')}
          now={NOW}
          timeZone={TZ}
          labels={EXEC_LABELS.provenance}
        />
      </CardFrame.Footer>
    </CardFrame>
  );
  const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
  return (
    <FigGroup title="Card shell">
      <FigSet
        name="CardFrame"
        page={PAGE}
        group="Card shell"
        desc="The tile card every executive card is drawn in: header with title, take and attention pill, a body in one of four states, and the provenance footer. Watch and act add a state rail and tint."
        variants={levels.flatMap((a) =>
          states.map((s) => ({
            props: { Attention: cap(a), State: cap(s) },
            width: 340,
            height: 256,
            node: shell(a, s),
          })),
        )}
      />
    </FigGroup>
  );
}

const KIND_NAME: Record<ExecViewKind, string> = {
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
  thumbs: 'Thumbs',
  agenda: 'Agenda',
  split: 'Split',
};
/** Card chrome around a view, from src/widgets/exec/size.ts: header 66, body padding 16, footer 38, slack 8. */
const CHROME = 66 + 16 + 38 + 8;

function DisplaySets() {
  return (
    <FigGroup title="Displays">
      <FigSet
        name="Display"
        page={PAGE}
        group="Displays"
        desc="One display per kind of view, drawn by ExecDisplay without a card. Each lays itself out by the width it is given (container queries); this is the default card width of its kind."
        variants={EXEC_VIEW_KINDS.map((kind) => {
          const view = sampleView(kind);
          const size = execViewSize(view);
          return {
            props: { Kind: KIND_NAME[kind] },
            width: size.w,
            height: Math.max(EXEC_KIND_SIZE[kind].min.h - CHROME, size.h - CHROME),
            node: <ExecDisplay view={view} title={KIND_NAME[kind]} now={NOW} timeZone={TZ} labels={EXEC_LABELS} />,
          };
        })}
      />
    </FigGroup>
  );
}

/** Everything on the Components page. */
export function ComponentsPage() {
  return (
    <>
      <RowSets />
      <PartSets />
      <FigureSets />
      <ShellSets />
      <DisplaySets />
    </>
  );
}
