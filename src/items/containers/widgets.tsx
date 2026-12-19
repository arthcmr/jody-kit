// Board declarations for the containers: Kanban and template frames, Links, Section, Calendar, Matrix and the Archive.
import { CalendarDays, Columns3, Grid2x2, Link2 } from 'lucide-react';
import type { Capabilities, Item, NestSpec, Point } from '../../board/core/types';
import { defineWidget, type AnyWidgetDef, type BoardWidgetDef } from '../../board/react/defs';
import { parityCapsFor, zone } from '../../board/core/model/registry';
import {
  FRAME_MIN,
  addColumnOps,
  cellsDropTarget,
  cellsNest,
  cellsReflow,
  frameModelOf,
} from '../../board/core/layout/cells';
import { LINKS_DEFAULT, LINKS_MIN, flowDropTarget, flowNest, flowReflow } from '../../board/core/layout/flow';
import {
  AREA,
  AREA_MIN,
  ARCH,
  ARCHIVE_MIN,
  archiveDropTarget,
  archiveNest,
  archiveReflow,
  freeDropTarget,
  freeNest,
} from '../../board/core/layout/free';
import { CAL, CAL_MIN, calRelayoutOps, calendarDropTarget, ymOf, ymd } from '../../board/core/layout/calendar';
import { matrix as M } from '../../board/core/layout';
import { TEMPLATES, frameDataFor, templateById } from '../../board/core/layout/templates';
import { IconArchive, IconSection } from '../../icons/board';
import { ArchiveZone } from './ArchiveZone';
import { Calendar } from './Calendar';
import { Frame, FRAME_LABELS } from './Frame';
import { LinkSet } from './LinkSet';
import { Matrix } from './Matrix';
import { Section } from './Section';
import { sampleArchive, sampleCalendar, sampleFrame, sampleLinks, sampleMatrix, sampleSection } from './samples';
import type { ArchiveItem, CalendarItem, FrameItem, LinkSetItem, MatrixItem, SectionItem } from './types';

/** Default size of a new planning matrix (dock/Dock.jsx newMatrix). */
export const MATRIX_DEFAULT = { w: 840, h: 690 } as const;

/** A container declaration plus `sample(seed)`: the container (id `type-1` unless given) and its children, seeded. */
export type ContainerWidgetDef<T extends Item = Item> = BoardWidgetDef<T> & {
  sample(seed?: number | string, at?: Point, id?: string): Item[];
};
const withSample = <T extends Item>(
  def: BoardWidgetDef<T>,
  fill: (base: Item, seed: number | string) => Item[],
  tpl?: string,
): ContainerWidgetDef<T> =>
  Object.assign(def, {
    sample(seed: number | string = 1, at: Point = { x: 0, y: 0 }, id = `${def.type}-1`): Item[] {
      const made = tpl ? templateItem(tpl, at) : { type: def.type, ...(def.create?.(at) as object) };
      const base = { ...(made as object), id, type: def.type, born: 0 } as Item;
      if (def.type === 'calendar') base.data = { ...base.data, view: 'month', day: '2026-01-14', month: '2026-01' };
      return fill(base, seed);
    },
  });

/** Containers count as 'zone' when dragged: they never drop into another container. */
const zoneKinds = () => ['zone'];

const randomId = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
/** New link items for URLs dropped or pasted on a Links card from outside the page. */
const makeLink = (type: string, data: Record<string, unknown>): Item => ({
  id: randomId('lnk'),
  type,
  x: 0,
  y: 0,
  w: 0,
  h: 0,
  by: 'you',
  born: Date.now(),
  data,
});

/**
 * A new item for a template id ('kanban', 'swot', 'calendar', 'eisenhower'...) with its top left at `at`: a `frame`
 * for the cell templates, a `calendar` or a `matrix`. Null for an unknown id. Add an `id` before storing it.
 */
export function templateItem(id: string, at: Point = { x: 0, y: 0 }): Omit<Item, 'id'> | null {
  const t = templateById(id);
  if (!t) return null;
  const base = { x: Math.round(at.x), y: Math.round(at.y), by: 'you', born: Date.now() };
  if (t.kind === 'calendar')
    return {
      ...base,
      type: 'calendar',
      w: t.w ?? CAL.w,
      h: t.h ?? CAL.h,
      data: { title: t.name, view: 'month', day: ymd(new Date()), month: ymOf(new Date()) },
    };
  if (t.kind === 'matrix') return { ...base, type: 'matrix', ...MATRIX_DEFAULT, data: {} };
  return { ...base, type: 'frame', w: t.w!, h: t.h!, data: frameDataFor(t)! };
}

/** Every template id, gallery order. */
export const TEMPLATE_IDS: readonly string[] = TEMPLATES.map((t) => t.id);

const withParity =
  (type: string, extra: Partial<Capabilities>) =>
  (item: Item): Capabilities => {
    const base = parityCapsFor(type)(item);
    const out: Capabilities = { ...base, ...extra };
    if (base.resize && extra.resize) out.resize = { ...base.resize, ...extra.resize };
    return out;
  };

// ------------------------------------------------------------------------------------------------- frame

const frameDrop = cellsDropTarget();
const frameDropParity = cellsDropTarget({ sameCell: 'free' });

/** Kanban and the other template frames. */
export const frameWidget: ContainerWidgetDef<FrameItem> = withSample(
  defineWidget<FrameItem>({
    type: 'frame',
    title: 'Kanban',
    icon: Columns3,
    category: 'containers',
    render: Frame,
    caps: {
      ...zone({ min: { ...FRAME_MIN }, resize: { reflow: (it, next, ctx) => cellsReflow(it, next, ctx) } }),
      drop: frameDrop,
      nest: cellsNest,
      solid: true, // D-105
      corner: { radius: 24 },
    },
    parityCaps: withParity('frame', {
      drop: frameDropParity,
      resize: { min: { ...FRAME_MIN }, reflow: (it, next, ctx) => cellsReflow(it, next, ctx) },
    }),
    kinds: zoneKinds,
    create: (at) => templateItem('kanban', at) as unknown as Partial<Omit<FrameItem, 'id' | 'type'>>,
    menu: (api) => [
      {
        id: 'add-column',
        label: FRAME_LABELS.addColumn,
        run: () => {
          const m = frameModelOf(api.item);
          api.apply(
            addColumnOps(api.item, m, api.children, { label: FRAME_LABELS.newColumn, tone: 'grey' }),
            FRAME_LABELS.undoAdd,
          );
        },
      },
    ],
  }),
  sampleFrame,
  'kanban',
);

// ------------------------------------------------------------------------------------------------- links

const linksDrop = flowDropTarget({ makeItem: makeLink });

/** The Links card. */
export const linksetWidget: ContainerWidgetDef<LinkSetItem> = withSample(
  defineWidget<LinkSetItem>({
    type: 'linkset',
    title: 'Links',
    icon: Link2,
    category: 'containers',
    render: LinkSet,
    caps: {
      ...zone({
        min: { ...LINKS_MIN },
        resize: { autoHeight: true, reflow: (it, next, ctx) => flowReflow(it, next, ctx) },
      }),
      drop: linksDrop,
      nest: flowNest,
      dock: { width: 420, view: 'compact' },
      fold: { height: 58, look: 'header' },
      solid: true, // D-105
      corner: { radius: 24 },
    },
    parityCaps: withParity('linkset', {
      drop: linksDrop,
      resize: { min: { ...LINKS_MIN }, autoHeight: true, reflow: (it, next, ctx) => flowReflow(it, next, ctx) },
    }),
    kinds: zoneKinds,
    create: (at) => ({
      x: Math.round(at.x),
      y: Math.round(at.y),
      w: LINKS_DEFAULT.w,
      h: LINKS_DEFAULT.h,
      sized: { h: true },
      by: 'you',
      born: Date.now(),
      data: { title: 'Links', view: 'gallery' },
    }),
  }),
  sampleLinks,
);

// ------------------------------------------------------------------------------------------------- section

const areaDrop = freeDropTarget();
const areaCaps: Capabilities = {
  // D-96, D-122: no top edge (the top corners still size it); D-120: the section corner set
  ...zone({ min: { ...AREA_MIN }, resize: { noEdges: ['n'] } }),
  drop: areaDrop,
  nest: freeNest,
  handles: { set: 'section' },
  corner: { radius: 16 },
};

/** Section (area). */
export const areaWidget: ContainerWidgetDef<SectionItem> = withSample(
  defineWidget<SectionItem>({
    type: 'area',
    title: 'Section',
    icon: IconSection,
    category: 'containers',
    render: Section,
    caps: (item) => (item.locked ? { ...areaCaps, move: false, resize: false } : areaCaps),
    parityCaps: withParity('area', { drop: areaDrop }),
    kinds: zoneKinds,
    create: (at) => ({
      x: Math.round(at.x),
      y: Math.round(at.y),
      w: AREA.w,
      h: AREA.h,
      by: 'you',
      born: Date.now(),
      data: { title: 'Section 1', stroke: 'grey' },
    }),
    menu: (api) => [{ id: 'rename', label: 'Rename', run: () => api.setEditing(true) }],
  }),
  sampleSection,
);

/** `section`: the same shell. With a `stage` it draws Jody's task section; otherwise a board section. */
export const sectionWidget: ContainerWidgetDef<SectionItem> = withSample(
  defineWidget<SectionItem>({
    ...areaWidget,
    type: 'section',
    title: 'Task section',
    parityCaps: parityCapsFor('section'),
  }),
  (base, seed) => sampleSection({ ...base, data: { title: 'Plan the offsite', stage: 'working', aut: 'ask' } }, seed),
);

// ------------------------------------------------------------------------------------------------- calendar

/** Carry-only membership by position (no layout, no folding): the calendar's day notes, the matrix's cards. */
const calendarCarry: NestSpec = {
  ...freeNest,
  // notes placed on a day carry `data.cal` ({ id, date, dx, dy }); the position decides which calendar
  accepts: (c) => !!(c.data as { cal?: unknown } | undefined)?.cal,
  fold: false,
};
const matrixCarry: NestSpec = { ...freeNest, fold: false };

/** The calendar template: Year, Month, Week and Day views (D-118). */
export const calendarWidget: ContainerWidgetDef<CalendarItem> = withSample(
  defineWidget<CalendarItem>({
    type: 'calendar',
    title: 'Calendar',
    icon: CalendarDays,
    category: 'containers',
    render: Calendar,
    caps: {
      ...zone({
        min: { ...CAL_MIN },
        resize: { reflow: (it, next, ctx) => calRelayoutOps(it, next, ctx.childrenOf(it.id)) },
      }),
      drop: calendarDropTarget(),
      // D-63: the calendar carries the notes on the month it shows (by position, like a section)
      nest: calendarCarry,
      solid: true, // D-105
      corner: { radius: 28 },
    },
    parityCaps: withParity('calendar', { drop: calendarDropTarget() }),
    kinds: zoneKinds,
    create: (at) => templateItem('calendar', at) as unknown as Partial<Omit<CalendarItem, 'id' | 'type'>>,
  }),
  sampleCalendar,
);

// ------------------------------------------------------------------------------------------------- matrix

/** The planning matrix (one per board in the app). */
export const matrixWidget: ContainerWidgetDef<MatrixItem> = withSample(
  defineWidget<MatrixItem>({
    type: 'matrix',
    title: 'Planning matrix',
    icon: Grid2x2,
    category: 'containers',
    render: Matrix,
    // a moved matrix carries what sits inside it (Board.jsx drag: planArea)
    caps: { ...zone({ min: { w: M.MATRIX_MIN.w, h: M.MATRIX_MIN.h } }), drop: M.matrixDropTarget(), nest: matrixCarry },
    parityCaps: withParity('matrix', { drop: M.matrixDropTarget() }),
    kinds: zoneKinds,
    create: (at) => ({
      x: Math.round(at.x),
      y: Math.round(at.y),
      ...MATRIX_DEFAULT,
      by: 'you',
      born: Date.now(),
      data: {},
    }),
  }),
  sampleMatrix,
);

// ------------------------------------------------------------------------------------------------- archive

/** The Archive. */
export const archiveWidget: ContainerWidgetDef<ArchiveItem> = withSample(
  defineWidget<ArchiveItem>({
    type: 'archive',
    title: 'Archive',
    icon: IconArchive,
    category: 'containers',
    render: ArchiveZone,
    caps: {
      ...zone({ min: { ...ARCHIVE_MIN }, resize: { reflow: archiveReflow } }),
      drop: archiveDropTarget(),
      nest: archiveNest,
      corner: { radius: 28 },
    },
    parityCaps: withParity('archive', {
      drop: archiveDropTarget(),
      nest: archiveNest,
      resize: { min: { ...ARCHIVE_MIN }, reflow: archiveReflow },
    }),
    kinds: zoneKinds,
    create: (at) => ({
      x: Math.round(at.x),
      y: Math.round(at.y),
      w: ARCH.minW,
      h: ARCH.minH,
      by: 'you',
      born: Date.now(),
      data: { title: 'Archive' },
    }),
  }),
  sampleArchive,
);

/** Every container declaration, for the registry. */
export const containerWidgets: AnyWidgetDef[] = [
  frameWidget,
  linksetWidget,
  areaWidget,
  sectionWidget,
  calendarWidget,
  matrixWidget,
  archiveWidget,
];
/** Same list, typed with `sample`. */
export const containerItems: ContainerWidgetDef[] = containerWidgets as ContainerWidgetDef[];
