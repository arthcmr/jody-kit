/**
 * The template table (templates/templates.js:21-38), as data. Frame sizes come from `sizeFor` (templates.js:44-49):
 * the `w`/`h` literals in the source are dead for frames (templates.js:50 overwrites them), so they are not kept.
 * Tints are tone names; the React layer maps them to palette tokens.
 */
import { FRAME } from './frameConst';

/** Cell tones (templates.js:15 `T`). */
export type Tone = 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'grey' | 'teal' | 'pink';
export const TONES: readonly Tone[] = ['blue', 'green', 'amber', 'red', 'violet', 'grey', 'teal', 'pink'];

export interface TemplateDef {
  id: string;
  name: string;
  blurb: string;
  tags: string[];
  /** 'frame' for cell templates; the Eisenhower entry is the Planning matrix and Calendar its own item. */
  kind: 'frame' | 'matrix' | 'calendar';
  cols: number;
  rows: number;
  /** Per cell, row by row. */
  labels: string[];
  hints: string[];
  tones: Tone[];
  /** Per cell: the Done cell (JK-34: a cell property, set here from the legacy label rule). */
  done: boolean[];
  /** Default size (frames: `sizeFor`; calendar 1400x1040; the matrix has its own default). */
  w?: number;
  h?: number;
}

/** Card the first size is planned around (templates.js:43). */
export const TEMPLATE_CARD = { w: 180, h: 112 } as const;

/** A frame's first size from the cards that go in it (templates.js:44-49). */
export function sizeFor(cols: number, rows: number): { w: number; h: number } {
  const rowsOfCards = rows === 1 ? 3 : rows === 2 ? 2 : 1;
  const cellW = FRAME.pad * 2 + TEMPLATE_CARD.w * 2 + FRAME.cardGap;
  const cellH = FRAME.label + rowsOfCards * TEMPLATE_CARD.h + (rowsOfCards - 1) * FRAME.cardGap + FRAME.pad;
  return {
    w: FRAME.pad * 2 + cols * cellW + (cols - 1) * FRAME.gap,
    h: FRAME.head + FRAME.pad * 2 + rows * cellH + (rows - 1) * FRAME.gap,
  };
}

/** The legacy Done rule (frameOps.js:63): a cell labelled "done" or "shipped". For the compat codec. */
export const doneFromLabels = (labels: readonly string[]): boolean[] =>
  labels.map((l) => /^(done|shipped)$/i.test(String(l || '').trim()));

type Cell = [label: string, tone: Tone, hint?: string];
type Src = Omit<TemplateDef, 'labels' | 'hints' | 'tones' | 'done' | 'kind'> & {
  kind?: TemplateDef['kind'];
  cells: Cell[];
};

const SRC: Src[] = [
  {
    id: 'eisenhower',
    name: 'Eisenhower matrix',
    blurb: 'Urgent and important: do, schedule, delegate, drop.',
    tags: ['prioritise', 'planning'],
    kind: 'matrix',
    cols: 2,
    rows: 2,
    cells: [
      ['Do now', 'amber'],
      ['Schedule', 'blue'],
      ['Delegate', 'violet'],
      ['Drop', 'grey'],
    ],
  },
  {
    id: 'calendar',
    name: 'Calendar',
    blurb: 'Put a note on a day: Jody reminds you and takes it on that day.',
    tags: ['calendar', 'month', 'reminders', 'schedule', 'dates'],
    kind: 'calendar',
    cols: 7,
    rows: 6,
    w: 1400,
    h: 1040,
    cells: Array.from({ length: 42 }, (): Cell => ['', 'grey']),
  },
  {
    id: 'kanban',
    name: 'Kanban',
    blurb: 'See the work move from to do to done.',
    tags: ['flow', 'project'],
    cols: 3,
    rows: 1,
    cells: [
      ['To do', 'grey', 'Everything waiting'],
      ['Doing', 'blue', 'Keep this short'],
      ['Done', 'green', 'Shipped'],
    ],
  },
  {
    id: 'one-three-five',
    name: '1-3-5 day',
    blurb: 'One big thing, three medium, five small. Nothing more today.',
    tags: ['day', 'prioritise'],
    cols: 1,
    rows: 3,
    cells: [
      ['1 big thing', 'red', 'The one that matters most'],
      ['3 medium things', 'amber'],
      ['5 small things', 'green'],
    ],
  },
  {
    id: 'ivy-lee',
    name: 'Ivy Lee method',
    blurb: 'Tonight, write the six most important things for tomorrow, in order. Work them top down.',
    tags: ['day', 'prioritise'],
    cols: 1,
    rows: 6,
    cells: ['1', '2', '3', '4', '5', '6'].map((n, i): Cell => [
      n,
      i === 0 ? 'blue' : 'grey',
      i === 0 ? 'Start here, and finish it before the next' : '',
    ]),
  },
  {
    id: 'frog',
    name: 'Eat the frog',
    blurb: 'Do the hardest task first, before anything else.',
    tags: ['day', 'focus'],
    cols: 2,
    rows: 1,
    cells: [
      ['The frog', 'green', 'The task you most want to avoid'],
      ['Then the rest', 'grey'],
    ],
  },
  {
    id: 'impact-effort',
    name: 'Impact and effort',
    blurb: 'Quick wins first, big bets planned, money pits dropped.',
    tags: ['prioritise', 'product'],
    cols: 2,
    rows: 2,
    cells: [
      ['Quick wins', 'green', 'High impact, low effort'],
      ['Big bets', 'blue', 'High impact, high effort'],
      ['Fill-ins', 'grey', 'Low impact, low effort'],
      ['Money pits', 'red', 'Low impact, high effort'],
    ],
  },
  {
    id: 'moscow',
    name: 'MoSCoW',
    blurb: 'Must, should, could and won’t have, for a launch or a sprint.',
    tags: ['prioritise', 'product'],
    cols: 4,
    rows: 1,
    cells: [
      ['Must have', 'red'],
      ['Should have', 'amber'],
      ['Could have', 'blue'],
      ['Won’t have', 'grey'],
    ],
  },
  {
    id: 'time-blocks',
    name: 'Time blocking',
    blurb: 'Give every part of the day a job.',
    tags: ['day', 'calendar'],
    cols: 1,
    rows: 4,
    cells: [
      ['Morning', 'blue', 'Deep work'],
      ['Midday', 'amber', 'Meetings and calls'],
      ['Afternoon', 'violet', 'Admin and replies'],
      ['Evening', 'grey', 'Plan tomorrow'],
    ],
  },
  {
    id: 'weekly-review',
    name: 'Weekly review',
    blurb: 'Get clear, get current, get creative (GTD).',
    tags: ['week', 'review'],
    cols: 3,
    rows: 1,
    cells: [
      ['Get clear', 'teal', 'Empty inboxes and notes'],
      ['Get current', 'blue', 'Calendar, projects, waiting on'],
      ['Get creative', 'violet', 'Someday, maybe, new ideas'],
    ],
  },
  {
    id: 'okrs',
    name: 'OKRs',
    blurb: 'One objective and the key results that prove it.',
    tags: ['goals', 'quarter'],
    cols: 1,
    rows: 4,
    cells: [
      ['Objective', 'violet', 'Where you want to be'],
      ['Key result 1', 'blue'],
      ['Key result 2', 'blue'],
      ['Key result 3', 'blue'],
    ],
  },
  {
    id: 'standup',
    name: 'Daily standup',
    blurb: 'Yesterday, today and what is in the way.',
    tags: ['team', 'day'],
    cols: 3,
    rows: 1,
    cells: [
      ['Yesterday', 'grey'],
      ['Today', 'blue'],
      ['Blockers', 'red'],
    ],
  },
  {
    id: 'retro',
    name: 'Start, stop, continue',
    blurb: 'A quick retro for a week, a project or a team.',
    tags: ['team', 'review'],
    cols: 3,
    rows: 1,
    cells: [
      ['Start', 'green'],
      ['Stop', 'red'],
      ['Continue', 'blue'],
    ],
  },
  {
    id: 'swot',
    name: 'SWOT',
    blurb: 'Strengths, weaknesses, opportunities and threats.',
    tags: ['strategy'],
    cols: 2,
    rows: 2,
    cells: [
      ['Strengths', 'green'],
      ['Weaknesses', 'amber'],
      ['Opportunities', 'blue'],
      ['Threats', 'red'],
    ],
  },
  {
    id: 'decision',
    name: 'Decision log',
    blurb: 'The call, the options, why, and when to look again.',
    tags: ['team', 'strategy'],
    cols: 4,
    rows: 1,
    cells: [
      ['Decision', 'violet'],
      ['Options', 'grey'],
      ['Why', 'blue'],
      ['Revisit on', 'amber'],
    ],
  },
];

/** Every template, with its effective default size. */
export const TEMPLATES: readonly TemplateDef[] = SRC.map(({ cells, kind = 'frame', ...t }) => {
  const labels = cells.map((c) => c[0]);
  return {
    ...t,
    kind,
    labels,
    hints: cells.map((c) => c[2] || ''),
    tones: cells.map((c) => c[1]),
    done: doneFromLabels(labels),
    ...(kind === 'frame' ? sizeFor(t.cols, t.rows) : {}),
  };
});

export const templateById = (id: string): TemplateDef | null => TEMPLATES.find((t) => t.id === id) || null;

/** The `data` of a new frame item for a template (templates.js:64), or null for the matrix and calendar. */
export function frameDataFor(t: TemplateDef): Record<string, unknown> | null {
  if (t.kind !== 'frame') return null;
  return {
    tpl: t.id,
    title: t.name,
    cols: t.cols,
    rows: t.rows,
    labels: [...t.labels],
    hints: [...t.hints],
    tones: [...t.tones],
    done: [...t.done],
  };
}
