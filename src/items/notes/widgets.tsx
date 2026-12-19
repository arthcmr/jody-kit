// Board declarations of the notes unit: sticky (with its sub-notes), text, stroke, sticker.
import { StickyNote, Type, PenLine, Smile } from 'lucide-react';
import type { Capabilities, ItemApi, MenuEntry, Point } from '../../board/core/types';
import { note, parityCapsFor } from '../../board/core/model/registry';
import { MAIN } from '../../board/core/layout/stack';
import { defineWidget, type AnyWidgetDef, type WidgetRenderProps } from '../../board/react/defs';
import { canHoldSteps } from './noteOps';
import { Sticky, type StickyProps } from './Sticky';
import { Sticker } from './Sticker';
import {
  stickyActions,
  type StickyActionKey,
  type StickyActionsOptions,
  type StickyQuadrant,
} from './stickyActionList';
import { Stroke } from './Stroke';
import { TextItem } from './TextItem';
import { stickerSample, stickySample, strokeSample, textSample, type SampleOptions } from './samples';
import type { Item } from '../../board/core/types';
import type { NoteApiExtras, StickerItem, StickyItem, StrokeItem, TextItemModel } from './types';

/** A widget def of this unit plus a seeded sample factory (items to put on a board). */
export type NoteItemDef = AnyWidgetDef & { sample(seed?: number | string, opts?: SampleOptions): Item[] };

/** Size of a new text item. */
export const TEXT_SIZE = { w: 220, h: 32 } as const;
/** Size of a sticker. */
export const STICKER_SIZE = 30;

/**
 * Capabilities of a sticky (unified profile). A main sticky: `note()` (aspect resize, steps, ports, the sticky corner
 * set). A small sticky or a sub-note: moves only (steps do not resize or hold steps; a small card is not resized). Link is
 * off (JK-15); `settings.enableByType.sticky.link = true` switches it on.
 */
export function stickyCaps(item: StickyItem): Capabilities {
  if (item.parent) return { move: true };
  if (item.data.size === 'small') return { move: true, ports: { sides: ['e', 'w'] } };
  const caps = note();
  if (!canHoldSteps(item)) delete caps.nest;
  return caps;
}

export interface NoteWidgetsOptions {
  /** Hover actions other than done / undo (focus, ask, delegate...) and their menu entries. */
  onStickyAction?(key: StickyActionKey, item: StickyItem): void;
  /** Planning quadrant of a sticky (picks its actions). Null on the Focus board. */
  quadrantOf?(item: StickyItem): StickyQuadrant;
  /** The `plan.zones` flag. */
  actionOptions?: StickyActionsOptions;
  /** Plan status chip text. */
  statusOf?(item: StickyItem): string | undefined;
  /** Number of files linked to a sticky. */
  inputsOf?(item: StickyItem): number;
  /** The viewer's id on shared pages. */
  meId?: string;
  /** jody-app flag `cards.stickyDefaults`. */
  stickyDefaults?: boolean;
  /** Sticker question answers. */
  onStickerAnswer?(option: string, item: StickerItem): void;
  /** Words of the sticky. */
  stickyLabels?: StickyProps['labels'];
}

/** Context menu entries from the hover action list: done / undo always, the rest when the app handles them. */
export function stickyMenu(api: ItemApi<StickyItem>, opts: NoteWidgetsOptions = {}): MenuEntry[] {
  const it = api.item;
  if (it.parent) {
    const done = !!it.data.done;
    return [
      {
        id: 'sticky.done',
        label: done ? 'Mark not done' : 'Mark done',
        checked: done,
        group: 'sticky',
        run: () => api.update({ done: !done }),
      },
    ];
  }
  return stickyActions(it.data, opts.quadrantOf?.(it) ?? null, opts.actionOptions)
    .filter((a) => opts.onStickyAction || a.key === 'done' || a.key === 'undo')
    .map((a) => ({
      id: `sticky.${a.key}`,
      label: a.aria || a.label,
      group: 'sticky',
      run: () => {
        if (a.key === 'done') api.update({ faded: true }, { label: 'Mark done' });
        else if (a.key === 'undo') api.update({ faded: false, shy: false }, { label: 'Undo' });
        opts.onStickyAction?.(a.key, it);
      },
    }));
}

/** The notes widgets, wired to app callbacks. */
export function createNoteWidgets(opts: NoteWidgetsOptions = {}): NoteItemDef[] {
  function StickyWidget({ item, api }: WidgetRenderProps<StickyItem>) {
    return (
      <Sticky
        item={item}
        api={api as ItemApi<StickyItem> & NoteApiExtras}
        quadrant={opts.quadrantOf?.(item) ?? null}
        onAction={opts.onStickyAction}
        actionOptions={opts.actionOptions}
        status={opts.statusOf?.(item)}
        inputs={opts.inputsOf?.(item)}
        meId={opts.meId}
        stickyDefaults={opts.stickyDefaults}
        labels={opts.stickyLabels}
      />
    );
  }
  function StickerWidget({ item, api }: WidgetRenderProps<StickerItem>) {
    return <Sticker item={item} api={api} onAnswer={opts.onStickerAnswer} />;
  }
  const stickyParity = parityCapsFor('sticky');

  const sticky = defineWidget<StickyItem>({
    type: 'sticky',
    title: 'Sticky',
    icon: StickyNote,
    category: 'notes',
    render: StickyWidget,
    caps: stickyCaps,
    parityCaps: stickyParity,
    kinds: () => ['card', 'note'],
    create: (at: Point) => ({ x: at.x, y: at.y, w: MAIN.w, h: MAIN.h, by: 'you', data: { text: '', color: 'butter' } }),
    menu: (api) => stickyMenu(api, opts),
  });

  const text = defineWidget<TextItemModel>({
    type: 'text',
    title: 'Text',
    icon: Type,
    category: 'notes',
    render: TextItem,
    caps: { move: true, resize: false },
    parityCaps: parityCapsFor('text'),
    kinds: () => ['text'],
    create: (at: Point) => ({ x: at.x, y: at.y, w: TEXT_SIZE.w, h: TEXT_SIZE.h, by: 'you', data: { text: '' } }),
  });

  const stroke = defineWidget<StrokeItem>({
    type: 'stroke',
    title: 'Drawing',
    icon: PenLine,
    category: 'notes',
    render: ({ item }) => <Stroke item={item} />,
    // the app gives strokes no handles
    caps: { move: true, resize: false },
    parityCaps: parityCapsFor('stroke'),
    kinds: () => ['ink'],
  });

  const sticker = defineWidget<StickerItem>({
    type: 'sticker',
    title: 'Sticker',
    icon: Smile,
    category: 'notes',
    render: StickerWidget,
    caps: { move: false, resize: false },
    parityCaps: parityCapsFor('sticker'),
    kinds: () => ['sticker'],
    create: (at: Point) => ({
      x: at.x,
      y: at.y,
      w: STICKER_SIZE,
      h: STICKER_SIZE,
      by: 'you',
      data: { kind: 'star', dx: 0, dy: 0 },
    }),
  });

  const withSample = (def: unknown, sample: NoteItemDef['sample']): NoteItemDef =>
    Object.assign(def as AnyWidgetDef, { sample });
  return [
    withSample(sticky, stickySample),
    withSample(text, textSample),
    withSample(stroke, strokeSample),
    // a sticker needs a card to sit on: the sample brings a sticky with it
    withSample(sticker, (seed = 1, o = {}) => {
      const host = stickySample(seed, o).find((i) => i.id.endsWith('-note'))!;
      return [host, ...stickerSample(seed, host)];
    }),
  ];
}

/** The notes widgets with no app callbacks (done / undo only on stickies), each with `sample(seed)`. */
export const noteItems: NoteItemDef[] = createNoteWidgets();
/** Same list as `noteItems`. */
export const noteWidgets: AnyWidgetDef[] = noteItems;
export const [stickyWidget, textWidget, strokeWidget, stickerWidget] = noteItems as [
  NoteItemDef,
  NoteItemDef,
  NoteItemDef,
  NoteItemDef,
];
