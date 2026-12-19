// Page "Primitives": every small part the executive cards are drawn with, in each of its visual variants. Where a part
// is a kit component (AttentionPill, DeltaChip, StatusPill, ConnectorLogo, Avatar, Progress, Skeleton) the specimen is
// that component. Where it is only markup inside a larger part (the status word of a ranked row, a heat cell, a
// timeline bar, a legend swatch) the specimen repeats that markup with the same classes and tokens; each says the
// file it mirrors, so a change there is easy to carry over.
import { Avatar, Progress, Skeleton, StatusPill, type ProgressTone } from 'jody-kit/primitives';
import { AttentionPill, DeltaChip } from 'jody-kit/widgets';
import { ConnectorLogo } from 'jody-kit/icons';
import { EXEC_LABELS } from 'jody-kit/exec';
import { heatInkVar, heatVar, stateVar } from 'jody-kit/tokens';
import { EXEC_CONNECTORS, execOf } from 'jody-kit/fixtures/exec';
import { FigGroup, FigSet, type FigVariant } from './_fig';

const PAGE = 'Primitives' as const;
type Tone = 'good' | 'warn' | 'crit' | 'neutral';
const TONES: readonly Tone[] = ['neutral', 'good', 'warn', 'crit'];
const TONE_NAME: Record<Tone, string> = { neutral: 'Neutral', good: 'Good', warn: 'Warn', crit: 'Crit' };

// src/widgets/exec/tone.ts
const TONE_SOFT: Record<Tone, string> = {
  good: 'bg-state-good-soft text-state-good-ink',
  warn: 'bg-state-warn-soft text-state-warn-ink',
  crit: 'bg-state-crit-soft text-state-crit-ink',
  neutral: 'bg-state-neutral-soft text-state-neutral-ink',
};
const TONE_PROGRESS: Record<Tone, ProgressTone> = { good: 'ok', warn: 'warn', crit: 'loss', neutral: 'viz' };

/** A neutral square as the logo slot's stand-in: the kit draws no third-party logos. */
const LOGO_SLOT =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><rect width="36" height="36" rx="8" fill="#9aa3b2"/><path d="M11 25l5-7 4 5 3-4 4 6z" fill="#fff"/></svg>',
  );

function StatusSets() {
  const attention: FigVariant[] = (['watch', 'act'] as const).map((level) => ({
    props: { Level: level === 'watch' ? 'Watch' : 'Act' },
    node: <AttentionPill level={level}>{EXEC_LABELS.attention[level]}</AttentionPill>,
  }));
  const deltas: Array<{ dir: string; judge: string; value: number; goodWhen?: 'up' | 'down' }> = [
    { dir: 'Up', judge: 'Good', value: 8.4, goodWhen: 'up' },
    { dir: 'Up', judge: 'Bad', value: 8.4, goodWhen: 'down' },
    { dir: 'Up', judge: 'Neutral', value: 8.4 },
    { dir: 'Down', judge: 'Good', value: -2.4, goodWhen: 'down' },
    { dir: 'Down', judge: 'Bad', value: -2.4, goodWhen: 'up' },
    { dir: 'Down', judge: 'Neutral', value: -2.4 },
    { dir: 'Flat', judge: 'Neutral', value: 0, goodWhen: 'up' },
  ];
  const promise = [
    { status: 'Open', tone: 'neutral' },
    { status: 'Kept', tone: 'green' },
    { status: 'At risk', tone: 'amber' },
    { status: 'Late', tone: 'red' },
  ] as const;
  return (
    <FigGroup title="Status">
      <FigSet
        name="AttentionPill"
        page={PAGE}
        group="Status"
        desc="The words for a card's attention level, on the state soft fill with a dot, in the card header. A calm card draws nothing, so there is no Calm variant."
        variants={attention}
      />
      <FigSet
        name="DeltaChip"
        page={PAGE}
        group="Status"
        desc="A signed change against an earlier value: the arrow and sign give the direction, the colour says whether that direction is good. Use under a headline number, never under a date."
        variants={deltas.map((d) => ({
          props: { Direction: d.dir, Judgement: d.judge },
          node: <DeltaChip value={d.value} unit="percent" goodWhen={d.goodWhen} label="vs last month" />,
        }))}
      />
      <FigSet
        name="PromiseStatus"
        page={PAGE}
        group="Status"
        desc="Where a promise stands, as a pill with a dot at the end of a promise row. The word is always shown, so colour is never the only cue."
        variants={promise.map((p) => ({
          props: { Status: p.status },
          // src/widgets/exec/parts/PromiseRow.tsx
          node: (
            <StatusPill tone={p.tone} dot className="!h-[20px] !px-2 !text-[11.5px]">
              {p.status}
            </StatusPill>
          ),
        }))}
      />
      <FigSet
        name="StatusWord"
        page={PAGE}
        group="Status"
        desc="The short judged word after the label of a ranked row (Above normal, Late). Tinted by the row's tone."
        variants={TONES.map((t) => ({
          props: { Tone: TONE_NAME[t] },
          // src/widgets/exec/parts/RankedRow.tsx
          node: (
            <span
              className={`max-w-[9em] flex-none truncate rounded-full px-1.5 py-[2px] text-[11px] font-semibold leading-[1.2] ${TONE_SOFT[t]}`}
            >
              {t === 'neutral' ? 'Usual' : t === 'good' ? 'Ahead' : t === 'warn' ? 'Watch' : 'Above normal'}
            </span>
          ),
        }))}
      />
      <FigSet
        name="PulseChip"
        page={PAGE}
        group="Status"
        desc="A short fact about a person as a chip at the end of a person row (2 late, 3 open). Tinted by its tone."
        variants={TONES.map((t) => ({
          props: { Tone: TONE_NAME[t] },
          // src/widgets/exec/parts/PersonPulseRow.tsx
          node: (
            <span
              className={`max-w-[9em] truncate rounded-full px-1.5 py-[3px] text-[11px] font-semibold leading-[1.15] ${TONE_SOFT[t]}`}
            >
              {t === 'neutral' ? '3 open' : t === 'good' ? '2 kept' : t === 'warn' ? '1 at risk' : '2 late'}
            </span>
          ),
        }))}
      />
      <FigSet
        name="ThumbBadge"
        page={PAGE}
        group="Status"
        desc="The age badge on a thumbnail (4 d), tinted by how long it has waited."
        variants={TONES.map((t) => ({
          props: { Tone: TONE_NAME[t] },
          // src/widgets/exec/parts/ThumbGrid.tsx
          node: (
            <span className={`rounded-full px-1.5 py-[3px] text-[11px] font-semibold leading-none ${TONE_SOFT[t]}`}>
              {t === 'crit' ? '12 d' : t === 'warn' ? '7 d' : '4 d'}
            </span>
          ),
        }))}
      />
    </FigGroup>
  );
}

function SourceSets() {
  const c = EXEC_CONNECTORS[0]!;
  const mono = (c.monogram ?? c.name.slice(0, 2)).slice(0, 2);
  const sizes = [
    { name: 'Small', px: 20, cls: 'jk-exec-src !rounded-[6px]', logoCls: 'rounded-[5px]' },
    { name: 'Large', px: 36, cls: 'jk-exec-src jk-exec-src-lg !rounded-[10px]', logoCls: 'rounded-[10px]' },
  ];
  const tiles: FigVariant[] = sizes.flatMap((s) => [
    {
      props: { State: 'Monogram', Size: s.name },
      node: (
        <ConnectorLogo size={s.px} alt={c.name} fallback={<span aria-hidden>{mono}</span>} className={s.cls} />
      ),
    },
    {
      props: { State: 'Not connected', Size: s.name },
      // the dashed look comes from `[data-off] > .jk-exec-src` (src/styles/exec.css): the wrapper carries data-off
      attrs: { 'data-off': '' },
      node: (
        <ConnectorLogo
          size={s.px}
          alt={`${c.name}, not connected`}
          fallback={<span aria-hidden>{mono}</span>}
          className={s.cls}
        />
      ),
    },
    {
      props: { State: 'With logo', Size: s.name },
      node: <ConnectorLogo src={LOGO_SLOT} size={s.px} alt={c.name} className={s.logoCls} />,
    },
  ]);
  return (
    <FigGroup title="Sources">
      <FigSet
        name="SourceTile"
        page={PAGE}
        group="Sources"
        desc="A source as a neutral two-letter monogram tile with a logo slot that the host fills with official artwork. Small in a card footer, large on a source card."
        variants={tiles}
      />
      <FigSet
        name="SourceStatus"
        page={PAGE}
        group="Sources"
        desc="The status pill of a source card. Every fixture connector is Mock: test data, not a live account."
        variants={[{ props: { Status: 'Mock' }, node: <StatusPill tone="neutral">Mock</StatusPill> }]}
      />
    </FigGroup>
  );
}

function PeopleSets() {
  const who = execOf('cfo');
  // src/widgets/exec/parts/PersonPulseRow.tsx: the avatar with the tone dot
  const dotted = (tone?: Exclude<Tone, 'neutral'>) => (
    <span className="relative inline-flex">
      <Avatar name={who.name} size="sm" />
      {tone && (
        <i
          role="img"
          aria-label={tone}
          className="absolute -bottom-0.5 -right-0.5 block h-[10px] w-[10px] rounded-full"
          style={{ background: stateVar(tone), boxShadow: '0 0 0 2px var(--panel)' }}
        />
      )}
    </span>
  );
  const variants: FigVariant[] = [
    {
      props: { Size: '20', Tone: 'None' },
      // src/widgets/exec/parts/ProvenanceRow.tsx
      node: <Avatar name={who.name} size="xs" className="!h-5 !w-5 !text-[9px]" />,
    },
    { props: { Size: '24', Tone: 'None' }, node: <Avatar name={who.name} size="xs" /> },
    { props: { Size: '28', Tone: 'None' }, node: dotted() },
    { props: { Size: '28', Tone: 'Good' }, node: dotted('good') },
    { props: { Size: '28', Tone: 'Warn' }, node: dotted('warn') },
    { props: { Size: '28', Tone: 'Crit' }, node: dotted('crit') },
  ];
  return (
    <FigGroup title="People">
      <FigSet
        name="Avatar"
        page={PAGE}
        group="People"
        desc="A person's initials on a tone picked from the name. 20 px in a card footer, 24 px in a ranked row, 28 px in promise and person rows, where a dot can add the person's overall tone."
        variants={variants}
      />
    </FigGroup>
  );
}

function BarSets() {
  const kinds = ['Plain', 'With marker', 'Segments', 'Segments with marker'] as const;
  const sizes = [
    { name: 'XS', size: 'xs' },
    { name: 'MD', size: 'md' },
    { name: 'LG', size: 'lg' },
  ] as const;
  const segs = [
    { value: 46, color: 'var(--viz-1)' },
    { value: 18, color: 'var(--viz-2)' },
    { value: 12, color: 'var(--viz-muted)' },
  ];
  const bar = (kind: (typeof kinds)[number], size: 'xs' | 'md' | 'lg', tone: Tone | 'series') => (
    <Progress
      size={size}
      max={100}
      label="Specimen"
      tone={tone === 'series' ? 'accent' : TONE_PROGRESS[tone]}
      value={kind === 'Plain' || kind === 'With marker' ? 62 : undefined}
      segments={kind.startsWith('Segments') ? segs : undefined}
      marker={kind.includes('marker') ? 84 : undefined}
      markerLabel={kind.includes('marker') ? 'Target' : undefined}
    />
  );
  const progress: FigVariant[] = [
    ...kinds.flatMap((k) =>
      sizes.map((s) => {
        const tone: Tone | 'series' = k.startsWith('Segments') ? 'series' : 'neutral';
        return {
          props: { Kind: k, Size: s.name, Tone: tone === 'series' ? 'Series' : 'Neutral' },
          width: 220,
          node: bar(k, s.size, tone),
        };
      }),
    ),
    ...(['good', 'warn', 'crit'] as const).flatMap((t) =>
      (['Plain', 'With marker'] as const).map((k) => ({
        props: { Kind: k, Size: 'XS', Tone: TONE_NAME[t] },
        width: 220,
        node: bar(k, 'xs', t),
      })),
    ),
  ];
  // src/widgets/exec/displays/TargetDisplay.tsx, StackedDisplay.tsx, SeriesDisplay.tsx; src/widgets/data/HeatStrip.tsx
  const square = (color: string) => (
    <i aria-hidden className="block h-[8px] w-[8px] flex-none rounded-[2px]" style={{ background: color }} />
  );
  const legend: FigVariant[] = [
    ...(
      [
        ['Series 1', 'var(--viz-1)'],
        ['Series 2', 'var(--viz-2)'],
        ['Good', stateVar('good')],
        ['Warn', stateVar('warn')],
        ['Crit', stateVar('crit')],
        ['Neutral', stateVar('neutral')],
        ['Muted', 'var(--viz-muted)'],
      ] as const
    ).map(([name, color]) => ({ props: { Shape: 'Square', Color: name }, node: square(color) })),
    {
      props: { Shape: 'Line', Color: 'Series 1' },
      node: <i aria-hidden className="block h-[2px] w-[12px] flex-none rounded-full" style={{ background: 'var(--viz-1)' }} />,
    },
    {
      props: { Shape: 'Line', Color: 'Plan' },
      node: <i aria-hidden className="block h-[2px] w-[12px] flex-none rounded-full" style={{ background: 'var(--viz-plan)' }} />,
    },
    {
      props: { Shape: 'Plan tick', Color: 'Plan' },
      node: <i aria-hidden className="block h-[10px] w-[2px] flex-none rounded-[1px] bg-viz-plan" />,
    },
    ...[0, 0.25, 0.5, 0.75, 1].map((s, i) => ({
      props: { Shape: 'Heat step', Color: `Step ${i + 1}` },
      node: <i aria-hidden className="block h-[8px] w-[14px] rounded-[2px]" style={{ background: heatVar(s) }} />,
    })),
  ];
  // src/widgets/data/HeatStrip.tsx: one cell of a strip (28 px tall; 26 px in a grid)
  const cell = (bg: string | undefined, ink: string | undefined, text: string | null, empty = false) => (
    <div
      className={`jk-heat-cell grid h-[28px] w-[40px] min-w-0 place-items-center rounded-[5px] text-[11.5px] font-medium tabular-nums${empty ? ' border border-dashed border-[color:var(--pline)]' : ''}`}
      style={{ background: bg, color: text ? ink : undefined }}
    >
      {text ? <span className="max-w-full truncate px-1">{text}</span> : null}
    </div>
  );
  const steps = [0, 0.25, 0.5, 0.75, 1];
  const heat: FigVariant[] = [
    ...steps.map((s, i) => ({ props: { Fill: `Step ${i + 1}`, Value: 'Hidden' }, node: cell(heatVar(s), undefined, null) })),
    ...steps.map((s, i) => ({
      props: { Fill: `Step ${i + 1}`, Value: 'Shown' },
      node: cell(heatVar(s), heatInkVar(s), String(3 + i * 4)),
    })),
    ...TONES.map((t) => ({ props: { Fill: TONE_NAME[t], Value: 'Hidden' }, node: cell(stateVar(t), undefined, null) })),
    ...TONES.map((t) => ({
      props: { Fill: TONE_NAME[t], Value: 'Shown' },
      node: cell(stateVar(t, 'soft'), stateVar(t, 'ink'), '$38K'),
    })),
    { props: { Fill: 'Empty', Value: 'Hidden' }, node: cell(undefined, undefined, null, true) },
  ];
  // src/widgets/data/StatusTimeline.tsx: a bar sits 4 px inside a 22 px track; a point is a rotated square
  const mark = (kind: 'Bar' | 'Point' | 'Progress', tone: Tone) =>
    kind === 'Point' ? (
      <span
        className="block h-[11px] w-[11px] rotate-45 rounded-[2px]"
        style={{ background: stateVar(tone), boxShadow: '0 0 0 2px var(--panel)' }}
      />
    ) : (
      <span
        className="block h-[14px] w-[120px] overflow-hidden rounded-[4px]"
        style={{ background: `color-mix(in srgb, ${stateVar(tone)} 32%, var(--panel))` }}
      >
        <span className="block h-full" style={{ width: kind === 'Bar' ? '100%' : '45%', background: stateVar(tone) }} />
      </span>
    );
  const timeline: FigVariant[] = (['Bar', 'Progress', 'Point'] as const).flatMap((k) =>
    TONES.map((t) => ({ props: { Kind: k, Tone: TONE_NAME[t] }, node: mark(k, t) })),
  );
  return (
    <FigGroup title="Bars and marks">
      <FigSet
        name="Progress"
        page={PAGE}
        group="Bars and marks"
        desc="A horizontal bar: plain, in segments (a stacked bar) and with a reference tick (target, plan, usual level). XS under a ranked row, MD under a headline number, LG in target and stacked views."
        variants={progress}
      />
      <FigSet
        name="LegendSwatch"
        page={PAGE}
        group="Bars and marks"
        desc="The mark before a legend label: a square for a segment or a series, a line for a chart line, a tick for the plan or target, a step of the heat ramp."
        variants={legend}
      />
      <FigSet
        name="HeatCell"
        page={PAGE}
        group="Bars and marks"
        desc="One cell of a heat strip or grid: a step of the sequential ramp, or a status tone (solid without a value, soft with one), or empty for no data."
        variants={heat}
      />
      <FigSet
        name="TimelineMark"
        page={PAGE}
        group="Bars and marks"
        desc="What sits on a status timeline lane: a bar for a span (its done part solid when it has progress) or a diamond for a due date, coloured by status."
        variants={timeline}
      />
    </FigGroup>
  );
}

function LoadingSets() {
  return (
    <FigGroup title="Loading">
      <FigSet
        name="Skeleton"
        page={PAGE}
        group="Loading"
        desc="Loading placeholder blocks. A card's loading state is built from these in the shape of its view."
        variants={[
          { props: { Shape: 'Line' }, node: <Skeleton width={160} height={11} /> },
          { props: { Shape: 'Circle' }, node: <Skeleton shape="circle" width={28} height={28} /> },
          {
            props: { Shape: 'Bar' },
            node: <Skeleton shape="block" width={220} height={12} style={{ borderRadius: 9999 }} />,
          },
          { props: { Shape: 'Block' }, node: <Skeleton shape="block" width={120} height={34} /> },
        ]}
      />
    </FigGroup>
  );
}

/** Everything on the Primitives page. */
export function PrimitivesPage() {
  return (
    <>
      <StatusSets />
      <SourceSets />
      <PeopleSets />
      <BarSets />
      <LoadingSets />
    </>
  );
}
