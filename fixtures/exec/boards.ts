// The persona boards (JK-71): a kit board per executive, generic over the card registry, and the chief executive's
// morning briefing. A persona board opens with a "Connected sources" row, then one section per card holding its eight
// variants in a 4 by 2 grid (columns: takes 1 to 4; rows: treatment A, then B), each captioned. Nothing here is per
// card: a persona with zero cards gives a board with a note, one with five gives five sections. Cards are `exec` items
// whose data comes from the host (`ExecHostProvider`, for example `execHost(day, scenario)`); each is sized by
// `execViewSize` for the view it draws on that day, so nothing is cut off. Pure and deterministic.
import type { Item } from 'jody-kit/board';
import {
  EXEC_CARDS,
  execCard,
  execCardSize,
  execCardsOf,
  execCrossCards,
  execSourceSize,
  execViewSize,
  type AnyExecCardSpec,
  type ExecItemData,
  type ExecView,
  type PersonaId,
  type SourceCategory,
  type TakeIndex,
  type TreatmentId,
} from 'jody-kit/exec';
import { region, type BoardFixture, type RegionInfo } from '../boards/build';
import { connectorsFor, type ExecConnector } from './connectors';
import { execData, execEdges, type ExecScenario } from './data';
import { EXEC_DAY_LABELS, dayOfMonth, type ExecDay } from './week';
import { execOf } from './world';

/** Room between cards in a grid, world units. */
export const EXEC_BOARD_GAP = 32;
/** Room between two sections stacked down the board. */
export const EXEC_SECTION_GAP = 120;
/** Padding inside a section, around its content. */
const PAD = 32;
/** Room above the content for the section's title tab. */
const HEAD = 16;
/** Height of a line of text (a section's question). */
const LINE = 32;
/** Source cards per row. */
const SOURCES_PER_ROW = 5;

/** Plain names of the source categories, for a source card. */
export const SOURCE_CATEGORY_LABELS: Record<SourceCategory, string> = {
  bank: 'Bank',
  spend: 'Spend',
  billing: 'Billing',
  accounting: 'Accounting',
  forecast: 'Forecast',
  crm: 'CRM',
  analytics: 'Product analytics',
  ads: 'Ads',
  support: 'Support',
  notes: 'Meeting notes',
  chat: 'Chat',
  calendar: 'Calendar',
  docs: 'Docs',
  code: 'Code',
  tracker: 'Issue tracker',
  incidents: 'Incidents',
  cloud: 'Cloud',
  design: 'Design',
  hiring: 'Hiring',
  hr: 'People system',
  promises: 'Promises',
  decisions: 'Decisions',
  cards: 'Exec cards',
};

export interface ExecBoardOptions {
  /** The card registry to lay out. Default: the kit's (`EXEC_CARDS`). */
  specs?: readonly AnyExecCardSpec[];
  /**
   * Cards of other people to add to the board, by id. A restricted card (people data) is added only to its owner's
   * board and the chief executive's: elsewhere it is left out (see `canShowExecCard`).
   */
  extraCards?: readonly string[];
  /** Which data sizes the cards: the day's (`normal`, default) or the heaviest edge case (`edge`). */
  scenario?: ExecScenario;
  /** Put each card's data into its item (`item.data.data`), for a board shown without a host. Default false. */
  embed?: boolean;
}

/** Whether a card may be shown on a persona's board: a restricted card only on its owner's board and the chief executive's. */
export function canShowExecCard(spec: AnyExecCardSpec, board: PersonaId): boolean {
  return spec.privacy !== 'restricted' || spec.persona === board || board === 'ceo';
}

/** The cards on a persona's board: its own, the cross-area cards shown to it, then the allowed extra cards. */
export function execBoardCards(persona: PersonaId, opts: ExecBoardOptions = {}): AnyExecCardSpec[] {
  const specs = opts.specs ?? EXEC_CARDS;
  const own = [...execCardsOf(persona, specs), ...execCrossCards(persona, specs)];
  const extra = (opts.extraCards ?? []).flatMap((id) => {
    const s = execCard(id, specs);
    return s && !own.includes(s) ? [s] : [];
  });
  return [...own, ...extra].filter((s) => canShowExecCard(s, persona));
}

/** The data that sizes a card: the day's, or its first edge case. */
function sizingData(cardId: string, day: ExecDay, scenario: ExecScenario): unknown {
  try {
    if (scenario === 'edge') return Object.values(execEdges(cardId))[0];
    return execData(cardId, day);
  } catch {
    // a data file that throws sizes its card at the default of its kind; the card shows its error state
    return undefined;
  }
}

/** The size of one variant: fits the view it draws with `data`, else the default of its kind. */
export function execVariantSize(
  spec: AnyExecCardSpec,
  take: TakeIndex,
  display: TreatmentId,
  data: unknown,
  width?: number,
): { w: number; h: number } {
  const t = spec.takes[take];
  if (width === undefined) return execCardSize(spec.id, take, display, [spec], data);
  if (t && data !== undefined && data !== null) {
    try {
      return execViewSize(t[display](data) as ExecView, { width });
    } catch {
      // a treatment that throws draws the error state: the default size will do
    }
  }
  return { w: width, h: execCardSize(spec.id, take, display, [spec]).h };
}

const caption = (take: number, display: TreatmentId) => `Take ${take + 1} · ${display.toUpperCase()}`;

function execItem(
  id: string,
  spec: AnyExecCardSpec,
  take: TakeIndex,
  display: TreatmentId,
  box: { x: number; y: number; w: number; h: number },
  embed: unknown,
): Item<ExecItemData> {
  const t = spec.takes[take]!;
  return {
    id,
    type: 'exec',
    ...box,
    by: 'jody',
    born: 0,
    data: {
      card: spec.id,
      take,
      display,
      caption: spec.takes.length > 1 ? caption(take, display) : undefined,
      label: `${spec.title}, take ${take + 1}, treatment ${display.toUpperCase()}: ${t.label}, ${t.kinds[display]}`,
      ...(embed !== undefined ? { data: embed } : {}),
    },
  };
}

const textItem = (id: string, text: string, x: number, y: number, w: number): Item => ({
  id,
  type: 'text',
  x,
  y,
  w,
  h: LINE,
  by: 'jody',
  born: 0,
  data: { text },
});

/** Moves items by dx, dy. */
const moved = <T extends Item>(items: readonly T[], dx: number, dy: number): T[] =>
  items.map((it) => ({ ...it, x: Math.round(it.x + dx), y: Math.round(it.y + dy) }));

/**
 * A card's eight variants in a 4 by 2 grid at (0, top): columns are takes 1 to 4 (each as wide as its widest
 * variant), rows are treatment A then B (each as tall as its tallest variant). A single-take card gives one card.
 */
export function variantGrid(
  spec: AnyExecCardSpec,
  day: ExecDay,
  top = 0,
  opts: Pick<ExecBoardOptions, 'scenario' | 'embed'> = {},
): Item<ExecItemData>[] {
  const data = sizingData(spec.id, day, opts.scenario ?? 'normal');
  const embed = opts.embed ? data : undefined;
  if (spec.takes.length === 1) {
    const s = execVariantSize(spec, 0, 'a', data);
    return [execItem(`${spec.id}@1a`, spec, 0, 'a', { x: 0, y: top, ...s }, embed)];
  }
  const takes = spec.takes.map((_, i) => i as TakeIndex);
  const sizes = takes.map((i) => (['a', 'b'] as const).map((d) => execVariantSize(spec, i, d, data)));
  const colW = sizes.map(([a, b]) => Math.max(a!.w, b!.w));
  const rowH = [0, 1].map((r) => Math.max(...sizes.map((c) => c[r]!.h)));
  const out: Item<ExecItemData>[] = [];
  let x = 0;
  takes.forEach((i) => {
    (['a', 'b'] as const).forEach((d, r) => {
      const s = sizes[i]![r]!;
      const y = top + (r === 0 ? 0 : rowH[0]! + EXEC_BOARD_GAP);
      out.push(execItem(`${spec.id}@${i + 1}${d}`, spec, i, d, { x, y, w: s.w, h: s.h }, embed));
    });
    x += colW[i]! + EXEC_BOARD_GAP;
  });
  return out;
}

/** The mock connectors that feed `cards`: the connected one of each category they read, in order of first use. */
export function execBoardSources(
  cards: readonly AnyExecCardSpec[],
): Array<{ connector: ExecConnector; feeds: string[] }> {
  const seen = new Map<string, { connector: ExecConnector; feeds: string[] }>();
  for (const spec of cards)
    for (const cat of spec.sources) {
      const c = connectorsFor(cat).find((x) => x.status === 'connected');
      if (!c) continue;
      const row = seen.get(c.id) ?? { connector: c, feeds: [] };
      if (!row.feeds.includes(spec.title)) row.feeds.push(spec.title);
      seen.set(c.id, row);
    }
  return [...seen.values()];
}

/** The "Connected sources" row: one source card per connector, `SOURCES_PER_ROW` to a row, at (0, 0). */
function sourceItems(cards: readonly AnyExecCardSpec[], prefix: string): Item<ExecItemData>[] {
  const rows = execBoardSources(cards);
  const sizes = rows.map((r) => execSourceSize(r.feeds));
  const out: Item<ExecItemData>[] = [];
  for (let start = 0, y = 0; start < rows.length; start += SOURCES_PER_ROW) {
    const line = rows.slice(start, start + SOURCES_PER_ROW);
    const h = Math.max(...sizes.slice(start, start + SOURCES_PER_ROW).map((s) => s.h));
    line.forEach((r, j) => {
      const s = sizes[start + j]!;
      out.push({
        id: `${prefix}src-${r.connector.id}`,
        type: 'exec',
        x: j * (s.w + EXEC_BOARD_GAP),
        y,
        w: s.w,
        h,
        by: 'jody',
        born: 0,
        data: {
          card: '',
          take: 0,
          display: 'a',
          label: `${r.connector.name}, ${SOURCE_CATEGORY_LABELS[r.connector.category]}, mock`,
          source: {
            name: r.connector.name,
            category: SOURCE_CATEGORY_LABELS[r.connector.category],
            monogram: r.connector.monogram,
            logo: r.connector.logo,
            status: 'Mock',
            feeds: r.feeds,
          },
        },
      });
    });
    y += h + EXEC_BOARD_GAP;
  }
  return out;
}

/** Stacks labelled sections down the board, each placed with its box at (0, y), `EXEC_SECTION_GAP` apart. */
function stack(parts: Array<{ id: string; title: string; content: Item[] }>): { items: Item[]; regions: RegionInfo[] } {
  const items: Item[] = [];
  const regions: RegionInfo[] = [];
  let y = 0;
  for (const p of parts) {
    if (!p.content.length) continue;
    const r = region(p.id, p.title, p.content, { pad: PAD, head: HEAD });
    const dx = -r.info.box.x;
    const dy = y - r.info.box.y;
    const box = { ...r.info.box, x: 0, y };
    items.push({ ...r.area, x: 0, y }, ...moved(r.items, dx, dy));
    regions.push({ ...r.info, box });
    y += box.h + EXEC_SECTION_GAP;
  }
  return { items, regions };
}

/**
 * A persona's comparison board for a day: "Connected sources" first, then one section per card (title, its question,
 * its eight variants in a 4 by 2 grid), stacked down the board. The chief executive's board also carries the
 * cross-area cards. Restricted cards appear only on their owner's board and the chief executive's.
 */
export function execBoard(persona: PersonaId, day: ExecDay = 'thu', opts: ExecBoardOptions = {}): BoardFixture {
  const cards = execBoardCards(persona, opts);
  const who = execOf(persona);
  const parts: Array<{ id: string; title: string; content: Item[] }> = [];
  parts.push({ id: `${persona}-sources`, title: 'Connected sources', content: sourceItems(cards, `${persona}-`) });
  for (const spec of cards) {
    const grid = variantGrid(spec, day, LINE + 12, opts);
    const w = Math.max(...grid.map((it) => it.x + it.w));
    parts.push({
      id: `sec-${spec.id}`,
      title: spec.title,
      content: [textItem(`q-${spec.id}`, spec.question, 0, 0, w), ...grid],
    });
  }
  if (!cards.length)
    parts.push({
      id: `${persona}-none`,
      title: who.role ?? persona,
      content: [textItem(`${persona}-none-text`, `No cards are registered for ${who.name} yet.`, 0, 0, 520)],
    });
  const { items, regions } = stack(parts);
  return {
    id: `exec-${persona}-${day}`,
    title: `${who.name}, ${who.role ?? persona}`,
    blurb: `${EXEC_DAY_LABELS[day]}: ${cards.length} ${cards.length === 1 ? 'card' : 'cards'}, every variant side by side`,
    items,
    regions,
    start: { x: -40, y: -40, z: 0.5 },
  };
}

/** The cards of the chief executive's morning, in reading order: an id, or a title as a fallback. */
export const BRIEFING_CARDS: ReadonlyArray<{ id: string; title: string }> = [
  { id: 'ceo.briefing', title: 'morning briefing' },
  { id: 'cross.promise-impact', title: 'promise with impact' },
  { id: 'ceo.promises', title: 'promise tracker' },
  { id: 'ceo.owe', title: 'what i owe' },
  { id: 'ceo.company', title: 'company panel' },
];

/** Finds a briefing card in the registry by id, else by title. */
function briefingSpec(
  want: { id: string; title: string },
  specs: readonly AnyExecCardSpec[],
): AnyExecCardSpec | undefined {
  return execCard(want.id, specs) ?? specs.find((s) => s.persona === 'ceo' && s.title.toLowerCase() === want.title);
}

/**
 * The chief executive's morning on a day, as a calm working board: the morning briefing large at the top left, the
 * other cards in two columns beside it and under it (each under the shortest column), each in its default variant
 * (take 1, treatment A). Cards that are not registered yet
 * are skipped: with none of the chief executive's own cards, the board holds the cross-area card alone.
 */
export function execBriefingBoard(
  day: ExecDay = 'thu',
  opts: Pick<ExecBoardOptions, 'specs' | 'embed'> = {},
): BoardFixture {
  const specs = opts.specs ?? EXEC_CARDS;
  const cards = BRIEFING_CARDS.flatMap((w) => {
    const s = briefingSpec(w, specs);
    return s ? [s] : [];
  });
  const who = execOf('ceo');
  const items: Item[] = [];
  const date = `${EXEC_DAY_LABELS[day]}, January ${dayOfMonth(day)}`;
  items.push(textItem('briefing-title', `${date}. Good morning, ${who.name.split(' ')[0]}.`, 0, 0, 720));
  const top = LINE + 24;
  const isLead = (s: AnyExecCardSpec) =>
    s.id === BRIEFING_CARDS[0]!.id || s.title.toLowerCase() === BRIEFING_CARDS[0]!.title;
  const lead = cards.find(isLead);
  const rest = cards.filter((s) => !isLead(s));
  const gap = EXEC_BOARD_GAP * 1.5;
  // columns: the lead's (wide), then two beside it; each card goes under the shortest column, taking its width when
  // it lands in the lead's, so the board fills evenly without a gap under a short briefing
  const cols: Array<{ x: number; y: number; w?: number }> = [];
  let x = 0;
  if (lead) {
    const data = sizingData(lead.id, day, 'normal');
    const kindW = execCardSize(lead.id, 0, 'a', [lead]).w;
    const s = execVariantSize(lead, 0, 'a', data, Math.round(Math.max(kindW * 1.5, 520)));
    items.push(briefingItem(lead, { x: 0, y: top, ...s }, opts.embed ? data : undefined));
    cols.push({ x: 0, y: top + s.h + gap, w: s.w });
    x = s.w + gap;
  }
  const widths = rest.map((s) => execVariantSize(s, 0, 'a', sizingData(s.id, day, 'normal')).w);
  const colW = Math.max(0, ...widths);
  for (let c = 0; c < 2; c++) cols.push({ x: x + c * (colW + gap), y: top });
  rest.forEach((spec) => {
    const data = sizingData(spec.id, day, 'normal');
    const col = cols.reduce((a, b) => (b.y < a.y ? b : a));
    const s = execVariantSize(spec, 0, 'a', data, col.w);
    items.push(briefingItem(spec, { x: col.x, y: col.y, ...s }, opts.embed ? data : undefined));
    col.y += s.h + gap;
  });
  return {
    id: `exec-briefing-${day}`,
    title: `${who.name}'s morning`,
    blurb: `${EXEC_DAY_LABELS[day]}: the morning briefing and the promises that move the company`,
    items,
    regions: [],
    start: { x: -60, y: -60, z: 0.75 },
  };
}

function briefingItem(
  spec: AnyExecCardSpec,
  box: { x: number; y: number; w: number; h: number },
  embed: unknown,
): Item<ExecItemData> {
  const t = spec.takes[0];
  return {
    id: `briefing-${spec.id}`,
    type: 'exec',
    ...box,
    by: 'jody',
    born: 0,
    data: {
      card: spec.id,
      take: 0,
      display: 'a',
      label: `${spec.title}: ${t.label}`,
      ...(embed !== undefined ? { data: embed } : {}),
    },
  };
}
