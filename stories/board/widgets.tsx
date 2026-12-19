// Test widgets for the board stories: a card, a sticky note with nested steps, a text block that grows with its content,
// a plain section and a three-column "To do / Doing / Done" frame that takes cards into its cells.
import { defineWidget, card, note, zone, createMemoryStore, type Item, type WidgetRenderProps } from 'jody-kit/board';
import { cellsDropTarget, cellsReflow } from 'jody-kit/board/core';

const surface =
  'relative h-full w-full overflow-hidden rounded-[18px] bg-[var(--panel)] shadow-[0_0_0_1px_var(--pline)]';

function CardView({ item, api }: WidgetRenderProps) {
  return (
    <div data-card="" className={`${surface} p-4`}>
      <div className="text-[13px] font-semibold text-ink">{String(item.data.title ?? 'Card')}</div>
      {!api.folded && <p className="mt-1 text-[12.5px] leading-snug text-ink/60">{String(item.data.text ?? '')}</p>}
    </div>
  );
}

function StickyView({ item, api }: WidgetRenderProps) {
  const steps = api.children.length;
  return (
    <div
      data-card=""
      className="relative h-full w-full rounded-[16px] bg-[var(--acc-soft)] p-3 shadow-[0_0_0_1px_var(--pline)]"
    >
      <div className="text-[13px] font-medium text-ink">{String(item.data.text ?? '')}</div>
      {steps > 0 && <div className="mt-1 text-[11px] text-ink/60">{steps} steps</div>}
    </div>
  );
}

function TextView({ item, api }: WidgetRenderProps) {
  return (
    <div data-card="" className="w-full rounded-[10px] p-2 text-[14px] leading-snug text-ink">
      {api.editing ? (
        <textarea
          aria-label="Text"
          autoFocus
          className="w-full resize-none bg-transparent outline-none"
          defaultValue={String(item.data.text ?? '')}
          onBlur={(e) => {
            api.update({ text: e.currentTarget.value });
            api.setEditing(false);
          }}
        />
      ) : (
        <p className="whitespace-pre-wrap">{String(item.data.text ?? 'Text')}</p>
      )}
    </div>
  );
}

function SectionView({ item }: WidgetRenderProps) {
  return (
    <div className="h-full w-full rounded-[24px] border border-[var(--pline)] bg-[color-mix(in_srgb,var(--panel)_45%,transparent)]">
      <div data-jk-grab="" className="px-5 pt-4 text-[13px] font-semibold text-ink/70">
        {String(item.data.title ?? 'Section')}
      </div>
    </div>
  );
}

function FrameView({ item }: WidgetRenderProps) {
  const labels = (item.data.labels as string[] | undefined) ?? [];
  return (
    <div className="flex h-full w-full flex-col rounded-[24px] border border-[var(--pline)] bg-[color-mix(in_srgb,var(--panel)_45%,transparent)]">
      <div data-jk-grab="" className="px-5 pt-4 text-[13px] font-semibold text-ink/70">
        {String(item.data.title ?? 'Frame')}
      </div>
      <div className="flex flex-1">
        {labels.map((l, i) => (
          <div
            key={l}
            className={`flex-1 px-4 pt-3 text-[12px] text-ink/60 ${i ? 'border-l border-[var(--pline)]' : ''}`}
          >
            {l}
          </div>
        ))}
      </div>
    </div>
  );
}

export const cardWidget = defineWidget({
  type: 'card',
  title: 'Card',
  render: CardView,
  caps: card({ min: { w: 160, h: 96 } }),
  create: () => ({ w: 240, h: 140, data: { title: 'New card', text: '' } }),
});
export const stickyWidget = defineWidget({
  type: 'sticky',
  title: 'Sticky',
  render: StickyView,
  caps: note(),
  create: () => ({ w: 180, h: 120, data: { text: 'Note' } }),
});
export const textWidget = defineWidget({
  type: 'text',
  title: 'Text',
  render: TextView,
  caps: card({
    min: { w: 120, h: 40 },
    resize: { autoHeight: true },
    link: false,
    tabs: undefined,
    dock: undefined,
    fold: undefined,
  }),
  create: () => ({ w: 260, h: 40, data: { text: 'Text' } }),
});
export const sectionWidget = defineWidget({
  type: 'section',
  title: 'Section',
  render: SectionView,
  caps: zone({ min: { w: 240, h: 160 } }),
  create: () => ({ w: 480, h: 320, data: { title: 'Section' } }),
});
export const frameWidget = defineWidget({
  type: 'frame',
  title: 'Frame',
  render: FrameView,
  caps: zone({
    min: { w: 480, h: 240 },
    drop: cellsDropTarget(),
    resize: { reflow: (it, next, ctx) => cellsReflow(it, next, ctx) },
  }),
});

export const WIDGETS = [cardWidget, stickyWidget, textWidget, sectionWidget, frameWidget];
export const TOOL_TYPES = { sticky: 'sticky', section: 'section', text: 'text' } as const;

export const cardItem = (id: string, x: number, y: number, title = id, extra: Partial<Item> = {}): Item => ({
  id,
  type: 'card',
  x,
  y,
  w: 240,
  h: 140,
  data: { title, text: 'Drag me, resize me, link me.' },
  ...extra,
});

export const basicItems = (): Item[] => [
  cardItem('a', 40, 40, 'Research'),
  cardItem('b', 320, 40, 'Plan'),
  cardItem('c', 40, 230, 'Write'),
  { id: 's1', type: 'sticky', x: 340, y: 240, w: 180, h: 120, data: { text: 'Remember the milk' } },
];

/** A grid of `n` cards. */
export const manyItems = (n: number): Item[] =>
  Array.from({ length: n }, (_, i) => cardItem(`m${i}`, (i % 25) * 280, Math.floor(i / 25) * 180, `Card ${i + 1}`));

export const containerItems = (): Item[] => [
  {
    id: 'kanban',
    type: 'frame',
    x: 40,
    y: 40,
    w: 780,
    h: 360,
    data: { title: 'Week', cols: 3, rows: 1, labels: ['To do', 'Doing', 'Done'] },
  },
  { id: 'sec', type: 'section', x: 880, y: 40, w: 420, h: 360, data: { title: 'Inbox' } },
  cardItem('t1', 80, 460, 'Call the bank'),
  cardItem('t2', 360, 460, 'Book flights'),
  cardItem('t3', 640, 460, 'Pay invoice'),
];

export const nestedItems = (): Item[] => [
  { id: 'n1', type: 'sticky', x: 60, y: 60, w: 200, h: 120, data: { text: 'Launch' } },
  {
    id: 'n1a',
    type: 'sticky',
    x: 60,
    y: 188,
    w: 200,
    h: 84,
    data: { text: 'Write the post' },
    parent: { id: 'n1', order: 0 },
  },
  {
    id: 'n1b',
    type: 'sticky',
    x: 60,
    y: 280,
    w: 200,
    h: 84,
    data: { text: 'Record the demo' },
    parent: { id: 'n1', order: 1 },
  },
  { id: 'n2', type: 'sticky', x: 360, y: 60, w: 200, h: 120, data: { text: 'Drop a note under me' } },
  { id: 'loose', type: 'sticky', x: 360, y: 300, w: 200, h: 84, data: { text: 'Drag me under "Drop a note"' } },
];

export const storeOf = (items: Item[]) => createMemoryStore(items);
