// The executive cards' contract (JK-63). A card is a spec: a typed input schema, an attention rule and four takes, each
// with two treatments. A treatment is a pure function from the card's data to an `ExecView`, a small serialisable view
// model. One display component draws each `kind`. Nothing here names a provider, holds JSX or reads a clock.
import type { ValueUnit } from '../../charts';
import type { CardFrameAttention, CardFrameState } from '../data/cardFrameContext';

// ---------------------------------------------------------------------------------------------- shared atoms

/** What a number measures: the chart units, or a calendar date (`date` "Jan 16", `monthYear` "Jun 2027") held as epoch ms. */
export type ExecUnit = ValueUnit | 'date' | 'monthYear';

/** A value with its unit. Displays format it; a treatment never builds a number string. `null` is "missing". */
export interface Fmt {
  /** The number, or epoch ms for the date units. */
  value: number | null;
  /** What it measures. */
  unit: ExecUnit;
  /** Currency prefix for `money` (default `$`). */
  currency?: string | null;
}

/**
 * A sentence that may hold values: plain text, or pieces of text and `Fmt` values in order. The display formats each
 * value in the host's locale, so a treatment never writes a number or a date into a string. Build one with the `say`
 * template tag: say`${money(d.cash)} in the bank`.
 */
export type Rich = string | ReadonlyArray<string | Fmt>;

/** A judgement on a value or a row. `good` on track, `warn` at risk, `crit` off, `neutral` no judgement (the default). */
export type Tone = 'good' | 'warn' | 'crit' | 'neutral';

/** Colour of a segment: a judgement, the chart blue (`accent`), or the quiet grey (`muted`: the rest, the expected, the plan). */
export type SegmentTone = Tone | 'accent' | 'muted';

/** A person, as little as a card needs. */
export interface Who {
  /** Stable id. */
  id: string;
  /** Full name. */
  name: string;
  /** Job title or team, one short phrase. */
  role?: string;
  /** Photo URL. Initials show without it. */
  avatar?: string;
}

/** A change against an earlier value. */
export interface Delta {
  /** The signed change, in `unit`. `null` hides the chip. */
  value: number | null;
  /** Unit of the change. `percent` is a percent change ("12%"). */
  unit: ValueUnit;
  /** With `percent`: a difference of two percentages, written in points ("2.5 pts"). */
  points?: boolean;
  /** Currency prefix for `money`. */
  currency?: string | null;
  /** Which direction is good news. Without it the chip is neutral (direction is shown, not judged). */
  goodWhen?: 'up' | 'down';
  /** What it is compared with, for example "vs last month". */
  label?: string;
}

/** A value against a target on one scale. */
export interface Target {
  /** Where it stands. */
  value: number;
  /** Where it should be. */
  target: number;
  /** Unit of both. */
  unit: ValueUnit;
  /** Currency prefix for `money`. */
  currency?: string | null;
  /** Name of the target, for example "Plan". */
  label?: string;
}

/** One part of a bar. */
export interface Segment {
  /** Name, shown in the legend. */
  label: string;
  /** Size, in the bar's unit. Zero and negative parts are listed in the legend and draw nothing. */
  value: number;
  /** Colour. Default `accent`. */
  tone?: SegmentTone;
}

// ---------------------------------------------------------------------------------------------- rows

/** A row of a ranked list: a name, a value, and optionally a bar, a reference tick, a person and a status word. */
export interface RankedRowData {
  /** Stable id. */
  id: string;
  /** Main text. */
  label: string;
  /** Second line, muted. */
  sub?: Rich;
  /** The value at the end of the row. */
  value: Fmt;
  /** Length of the row's bar as a share of the longest (0 to 1). No bar without it. */
  share?: number;
  /** A reference tick on the bar, on the same 0 to 1 scale (the usual level, the plan). */
  mark?: number;
  /** Judgement: colours the bar and the value. */
  tone?: Tone;
  /** A person in front of the row (an owner). */
  who?: Who;
  /** A status word after the label, for example "Late". Its colour follows `tone`. */
  status?: string;
}

/** Where a promise stands. `kept` delivered, `open` on track, `at-risk` may slip, `late` past its date. */
export type PromiseStatus = 'open' | 'kept' | 'at-risk' | 'late';

/** A promise: who said they would do what, by when, and what it moves. */
export interface PromiseRowData {
  /** Stable id. */
  id: string;
  /** What was promised, in the promiser's words. */
  text: string;
  /** Who promised. */
  owner: Who;
  /** When it is due, epoch ms. `null` when no date was given. */
  due: number | null;
  /** Where it stands. */
  status: PromiseStatus;
  /** What is at stake, for example the cash it moves. */
  stake?: Fmt;
  /** Name of the stake, for example "of this month's plan". */
  stakeLabel?: Rich;
  /** Who is waiting on it (a customer, a person). */
  to?: string;
}

/** A person with a few chips and a last-contact time. */
export interface PersonPulse {
  /** The person. */
  who: Who;
  /** Short facts, for example "2 late", "3 open". */
  chips: Array<{ label: Rich; tone?: Tone }>;
  /** A value at the end of the row. */
  value?: Fmt;
  /** Last contact, epoch ms (a 1:1, a reply). Shown as an age. */
  lastAt?: number | null;
  /** Overall judgement: a dot on the avatar. */
  tone?: Tone;
  /** One muted line under the name instead of the role. */
  note?: Rich;
}

// ---------------------------------------------------------------------------------------------- shapes

/** A bar or a point on a lane of a timeline. */
export interface LaneBar {
  /** Start, epoch ms. */
  start: number;
  /** End, epoch ms. Equal to `start` draws a point (a due date, a milestone). */
  end: number;
  /** Judgement. Default `neutral`. */
  tone?: Tone;
  /** Text inside or beside the bar. */
  label?: string;
  /** Share done, 0 to 1: the solid part of the bar. */
  progress?: number;
}

/** One row of a timeline. */
export interface Lane {
  /** Stable id. */
  id: string;
  /** Name of the row. */
  label: string;
  /** Muted text under the name (a value, an owner). */
  sub?: Rich;
  /** What sits on the row. */
  bars: LaneBar[];
}

/** A stage of a funnel. */
export interface Stage {
  /** Name. */
  label: string;
  /** Count at this stage. */
  value: number;
  /** The same stage in the earlier period, for the change. */
  previous?: number | null;
  /** Which way the change is good news: `up` (default), `down`, or `none` to show it unjudged. */
  goodWhen?: 'up' | 'down' | 'none';
}

/** One bar of a stacked chart: one value per legend entry. */
export interface StackedBar {
  /** Name of the bar ("This month", "Usual"). */
  label: string;
  /** One value per legend entry, in legend order. */
  values: number[];
  /** A reference tick on this bar, in the bars' unit. */
  mark?: number;
}

/** A category of a stacked chart. */
export interface LegendItem {
  /** Name. */
  label: string;
  /** Colour by judgement. Without it the categories take the series colours in order. */
  tone?: SegmentTone;
}

/** A cell of a heat strip or grid. */
export interface HeatCell {
  /** What the cell stands for ("31 to 60 days"), read as its name. Leave it out for a day and give `at`. */
  label?: string;
  /** The day the cell stands for, epoch ms: the cell is named by its date. */
  at?: number;
  /** The value. `null` is "no data" (an empty cell). */
  value: number | null;
  /** Colour by judgement, for the `status` scale. */
  tone?: Tone;
  /**
   * What the cell writes and is read as, instead of `value` in the view's unit: a value in its own unit, built with
   * `say` (say`${money(84_000)}` in a grid of counts), or a short word. `value` still sets the shade.
   */
  text?: Rich;
}

/** A line of a series chart. */
export interface Series {
  /** Name. */
  label: string;
  /** One value per x position; `null` leaves a gap. */
  values: Array<number | null>;
  /**
   * The last point is for a period that is not over (this week so far): the last segment is drawn dashed, its point
   * hollow, and its tooltip says "so far", so a dip that is only a partial period does not read as a fall.
   */
  partial?: boolean;
}

/** A column of a table. */
export interface Column {
  /** Heading. */
  label: string;
  /** `end` right-aligns (numbers). Default `start`. */
  align?: 'start' | 'end';
  /**
   * How much the column matters when the card is narrow: 1 (the default) is always shown; 2 and 3 are left out, 3
   * first, when the columns would not fit the card's width. Give the row's name and its main figure 1.
   */
  priority?: 1 | 2 | 3;
}

/**
 * A table cell: text, a value, or a rich sentence (`say`), any of them with a judgement. A toned cell is bold in its
 * ink; give a status column its word ("Late") as the text, so colour is never the only cue.
 */
export type Cell = string | Fmt | { text?: Rich; value?: Fmt; tone?: Tone };

/** A thumbnail. */
export interface Thumb {
  /** Stable id. */
  id: string;
  /** Caption. */
  title: string;
  /** Image URL. A neutral placeholder shows without it. */
  src?: string;
  /** Muted second line (project, author). */
  meta?: Rich;
  /** A short badge on the image: an age (say`${days(4)}`) or a word ("No review"), with its judgement. */
  badge?: ThumbBadge;
}

/** The badge on a thumbnail. */
export interface ThumbBadge {
  /** What it says. */
  label: Rich;
  /** Its judgement. Default `neutral`. */
  tone?: Tone;
}

/** A group of an agenda (a day, a part of the day). */
export interface AgendaBlock {
  /** Stable id. */
  id: string;
  /** Start of the block, epoch ms. Drawn as its heading ("Wed, Jan 14") unless `label` is set. */
  at?: number;
  /** Heading text instead of the date. */
  label?: string;
  /** Marks the block as today. */
  today?: boolean;
  /** What happens in it. */
  items: Array<{
    /** Stable id. */
    id: string;
    /** Main text. */
    title: string;
    /** Muted second line. */
    sub?: Rich;
    /** Judgement: a dot in front. */
    tone?: Tone;
    /** A value at the end. */
    value?: Fmt;
    /** A person in front. */
    who?: Who;
  }>;
}

// ---------------------------------------------------------------------------------------------- the union

/**
 * What a treatment returns: the whole content of a card body as data. Add a kind by adding a member here and one
 * display in `displays/`; nothing else changes.
 */
export type ExecView =
  | {
      /** One headline number. */
      kind: 'stat';
      value: Fmt;
      /** What the number is. */
      label: string;
      delta?: Delta;
      /** Trend, oldest first. */
      spark?: number[];
      target?: Target;
      /** One supporting sentence. */
      note?: Rich;
      /** Judgement of the number. */
      tone?: Tone;
    }
  | {
      /** One bar in parts against a target tick. */
      kind: 'target';
      segments: Segment[];
      target: number;
      unit: ValueUnit;
      currency?: string | null;
      /** Name of the target ("Plan"). */
      targetLabel?: string;
      /** End of the scale when it should reach past the target and the parts. */
      max?: number;
      /** One supporting sentence. */
      caption?: Rich;
    }
  | {
      /** Rows with a value, largest or worst first. */
      kind: 'ranked';
      rows: RankedRowData[];
      total?: Fmt;
      /** Name of the total. */
      totalLabel?: string;
      /**
       * One sentence above the rows. With no rows it is the answer ("Nothing is late."): the card shows it, not its
       * empty state, because "nothing" is what the card was asked.
       */
      summary?: Rich;
    }
  | {
      /** Promises with owner, date, status and stake. */
      kind: 'promises';
      rows: PromiseRowData[];
      /** One sentence above the rows. */
      summary?: Rich;
    }
  | {
      /** People with chips. */
      kind: 'people';
      rows: PersonPulse[];
      /** One sentence above the rows. With no rows it is the answer ("Everyone has met their manager this month."). */
      summary?: Rich;
    }
  | {
      /** Bars and points on a date axis. */
      kind: 'timeline';
      lanes: Lane[];
      /** Left edge of the axis, epoch ms. */
      start: number;
      /** Right edge of the axis, epoch ms. */
      end: number;
      /** Draws the today line here, epoch ms. */
      today?: number;
    }
  | {
      /** Stages with the drop between them. */
      kind: 'funnel';
      stages: Stage[];
    }
  | {
      /** A few bars split by the same categories. */
      kind: 'stacked';
      bars: StackedBar[];
      legend: LegendItem[];
      unit: ValueUnit;
      currency?: string | null;
    }
  | {
      /** Cells coloured by value: one row (a strip) or a grid. */
      kind: 'heat';
      cells: HeatCell[];
      /** `sequential` shades by value on one hue; `status` colours by each cell's `tone`. */
      scale: 'sequential' | 'status';
      /** Cells per row. Default: all in one row. */
      columns?: number;
      /** Names of the rows of a grid, top to bottom. */
      rows?: string[];
      /** Names of the columns of a grid, left to right. */
      cols?: string[];
      unit?: ValueUnit;
      currency?: string | null;
      /** One supporting sentence. */
      caption?: Rich;
      /**
       * The values the lightest and the strongest shade stand for (`sequential`). Default: the cells' own smallest and
       * largest values, so close values still show a pattern. Give `[0, max]` when the distance from zero is the point.
       */
      domain?: [number, number];
      /** Write each value (or `text`) in its cell when the cells are wide enough. Default true. */
      values?: boolean;
    }
  | {
      /** Lines over time, with an optional plan line. */
      kind: 'series';
      series: Series[];
      plan?: Series;
      unit: ValueUnit;
      currency?: string | null;
      /**
       * Where the value axis starts. `zero` (the default) for money and counts, whose size must not be exaggerated;
       * `fit` for rates and usage, where a zero baseline flattens a real change into a straight line (JK-74).
       */
      yDomain?: 'zero' | 'fit';
      /** X positions, epoch ms. A day is best given as noon in the host's zone, so it is the same date in UTC (the axis) and locally. */
      x: number[];
    }
  | {
      /** A small read-only table. */
      kind: 'table';
      columns: Column[];
      rows: Cell[][];
    }
  | {
      /** Thumbnails. */
      kind: 'thumbs';
      items: Thumb[];
      /** `grid` (default): equal tiles. `hero`: the first item large across the card, the rest in a row under it. */
      layout?: 'grid' | 'hero';
    }
  | {
      /** Items grouped under headings (days). */
      kind: 'agenda';
      blocks: AgendaBlock[];
    }
  | {
      /** Two small views side by side (stacked when the card is narrow). At most two, and never a split inside a split. */
      kind: 'split';
      parts: ExecView[];
    };

/** Every kind of view, in the order of the union. */
export const EXEC_VIEW_KINDS = [
  'stat',
  'target',
  'ranked',
  'promises',
  'people',
  'timeline',
  'funnel',
  'stacked',
  'heat',
  'series',
  'table',
  'thumbs',
  'agenda',
  'split',
] as const satisfies ReadonlyArray<ExecView['kind']>;

/** A kind of view. */
export type ExecViewKind = ExecView['kind'];

/** The view of one kind. */
export type ExecViewOf<K extends ExecViewKind> = Extract<ExecView, { kind: K }>;

// ---------------------------------------------------------------------------------------------- specs

/** Whose card it is. */
export type PersonaId = 'ceo' | 'cfo' | 'cro' | 'cto' | 'cpo' | 'cmo' | 'design' | 'people';

/** Every persona, in the order of the brief. */
export const PERSONA_IDS: readonly PersonaId[] = ['ceo', 'cfo', 'cro', 'cto', 'cpo', 'cmo', 'design', 'people'];

/**
 * A category of source a card reads. Never a provider name: a host maps its own connectors to these.
 * `promises`, `decisions` and `cards` are Jody's own records (the promise tracker, the decision log, other cards).
 */
export type SourceCategory =
  | 'bank'
  | 'spend'
  | 'billing'
  | 'accounting'
  | 'forecast'
  | 'crm'
  | 'analytics'
  | 'ads'
  | 'support'
  | 'notes'
  | 'chat'
  | 'calendar'
  | 'docs'
  | 'code'
  | 'tracker'
  | 'incidents'
  | 'cloud'
  | 'design'
  | 'hiring'
  | 'hr'
  | 'promises'
  | 'decisions'
  | 'cards';

/** Every source category. */
export const SOURCE_CATEGORIES: readonly SourceCategory[] = [
  'bank',
  'spend',
  'billing',
  'accounting',
  'forecast',
  'crm',
  'analytics',
  'ads',
  'support',
  'notes',
  'chat',
  'calendar',
  'docs',
  'code',
  'tracker',
  'incidents',
  'cloud',
  'design',
  'hiring',
  'hr',
  'promises',
  'decisions',
  'cards',
];

/** Which of a take's two treatments. */
export type TreatmentId = 'a' | 'b';

/** Index of a take. */
export type TakeIndex = 0 | 1 | 2 | 3;

/**
 * One take on what a card shows, in two treatments. `a` and `b` show the same facts in different kinds of view:
 * `kinds.a` and `kinds.b` must differ, and each treatment must return the kind it declares (the frame needs the kind
 * before there is data, for the loading placeholder and the default size; `checkSpec` verifies both).
 */
export interface Take<D> {
  /** Stable id within the card, kebab case ("months-left"). */
  id: string;
  /** What this take shows, sentence case ("Months of cash left"). It is the card's subtitle. */
  label: string;
  /** The kind each treatment returns. */
  kinds: { a: ExecViewKind; b: ExecViewKind };
  /** Treatment A. Pure. */
  a(d: D): ExecView;
  /** Treatment B. Pure, and a different kind of view from A. */
  b(d: D): ExecView;
}

/** A card's takes: four for a persona's card, one for a cross-area card (JK-73). */
export type ExecTakes<D> = [Take<D>, Take<D>, Take<D>, Take<D>] | [Take<D>];

/** A card: one question, answered from typed, source-agnostic data `D` that a host fills from any backend. */
export interface ExecCardSpec<D = unknown> {
  /** `<persona>.<card>`, for example `cfo.runway`. */
  id: string;
  /** Whose card it is. */
  persona: PersonaId;
  /** Card title, sentence case. */
  title: string;
  /** The Monday-morning question it answers. */
  question: string;
  /** Categories of source it reads. */
  sources: SourceCategory[];
  /** `restricted`: people data. A host shows it only on its owner's board and the chief executive's. */
  privacy?: 'restricted';
  /**
   * `cross`: a cross-area card (JK-73). It reads several people's areas, is shown to `persona` (who it is for), has id
   * `cross.<card>`, and is built once: a single take. `execCardsOf(persona)` leaves it out; `execCrossCards` lists it.
   */
  scope?: 'cross';
  /** What the empty card says: what would appear, and which source category is missing. One or two sentences. */
  emptyText: string;
  /** What the card says when its data could not be read. Default: "Couldn't refresh {title}." */
  errorText?: string;
  /** When the card asks for attention. State the thresholds in its TSDoc. `calm` is the normal answer. */
  attention(d: D): CardFrameAttention;
  /** Four takes, the default first. A cross-area card (`scope: 'cross'`) has exactly one. */
  takes: ExecTakes<D>;
}

/**
 * An executive's headline: the one number the chief executive's company panel shows for them, read off one of their
 * own cards' data with that card's thresholds (JK-76). Because the panel reads the same data through the same rule, the
 * panel and the executive's own card can never disagree.
 */
export interface ExecHeadline<D = unknown> {
  /** Whose number it is. */
  persona: PersonaId;
  /** The card whose data it reads: one of the persona's own (`<persona>.<card>`). */
  cardId: string;
  /** What the number is, sentence case ("Months of cash"). */
  label: string;
  /** What it measures. */
  unit: ValueUnit;
  /** Which direction is good news. */
  goodWhen: 'up' | 'down';
  /** The number and its judgement from the card's data. `tone` is the off-track rule: `neutral` on track, `warn` at
   * risk, `crit` off track, from the card's own thresholds. `target` is the line it is held to, when there is one. */
  read(d: D): {
    value: number | null;
    tone: Tone;
    target?: number | null;
    targetLabel?: string;
    currency?: string | null;
  };
}

/** A headline whose data type is not known here (a registry entry). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyExecHeadline = ExecHeadline<any>;

/** A spec whose data type is not known here (a registry entry). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyExecCardSpec = ExecCardSpec<any>;

/** Which variant of a card to draw. */
export interface ExecVariant {
  /** Index of the take. */
  take: TakeIndex;
  /** Which treatment. */
  display: TreatmentId;
}

/** What a host knows about a card right now. */
export interface ExecCardState<D = unknown> {
  /** Body state. Default `ready` when there is data, else `empty`. */
  state?: Extract<CardFrameState, 'ready' | 'loading' | 'empty' | 'error'>;
  /** The card's data. */
  data?: D;
}

/** A source a card was filled from, as the provenance row shows it. */
export interface ExecSource {
  /** Stable id. */
  id: string;
  /** Name of the source as the host calls it. */
  name: string;
  /** Category it fills. */
  category: SourceCategory;
  /** Two letters shown on the neutral tile while there is no logo. */
  monogram: string;
  /** URL of the logo. The slot: empty until the host supplies official artwork. */
  logo?: string;
  /** False when it is not connected. */
  connected?: boolean;
}
