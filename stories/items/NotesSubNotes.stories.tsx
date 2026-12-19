import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useMemo, useReducer, useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import {
  AddStep,
  DropSlot,
  StepConnector,
  Sticky,
  addSubNoteOps,
  noteItems,
  stepsIn,
  type NoteApiExtras,
  type StickyItem,
} from 'jody-kit/items';
import {
  createBoardStore,
  childrenOf,
  stackSlot,
  removeWithStepsOps,
  type Item,
  type ItemApi,
  type Op,
} from 'jody-kit/board/core';
import { stickyColor } from 'jody-kit/tokens';
import { mockApi } from '../../src/board/react/mockApi';

let seq = 0;
const newId = () => `n${++seq}`;

/**
 * A tiny local board for stories: a memory store, items placed at their x, y, a render per widget type, and the
 * step column layers (connector, Add a step) drawn the way the board layer will. `zoom` scales the world.
 */
function LocalBoard({
  items,
  zoom = 1,
  w = 560,
  h = 420,
  editingId = null,
  selectedId = null,
}: {
  items: Item[];
  zoom?: number;
  w?: number;
  h?: number;
  editingId?: string | null;
  selectedId?: string | null;
}) {
  const store = useMemo(() => createBoardStore({ items }), [items]);
  const [, bump] = useReducer((x: number) => x + 1, 0);
  useEffect(() => store.subscribe(bump), [store]);
  const order = store.getOrder();
  const [editing, setEditing] = useState<string | null>(editingId);
  const [selected, setSelected] = useState<string | null>(selectedId);
  const run = (ops: Op[], label: string) => store.apply({ ops, label, undo: 'step', source: 'user' });
  const all = order.map((id) => store.getItem(id)!).filter(Boolean);
  const apiFor = (it: Item): ItemApi & NoteApiExtras => {
    const parentItem = it.parent ? store.getItem(it.parent.id) : undefined;
    const children = childrenOf(store, it.id);
    return {
      ...mockApi(it, {
        editing: editing === it.id,
        selected: selected === it.id,
        children,
        onEditing: (on) => setEditing(on ? it.id : null),
        onSelect: () => setSelected(it.id),
        onRemove: () =>
          run(
            removeWithStepsOps([it.id], { getItem: store.getItem, childrenOf: (id) => childrenOf(store, id) }),
            'Remove',
          ),
        onOps: (ops, label) => run(ops, label),
      }),
      update: (data, o) => run([{ op: 'patch', id: it.id, set: {}, data }], o?.label ?? 'Edit'),
      parentItem,
      siblings: parentItem ? childrenOf(store, parentItem.id) : undefined,
      editItem: (id) => {
        setSelected(id);
        setEditing(id);
      },
      newId,
    };
  };
  const render = (it: Item) => {
    const def = noteItems.find((d) => d.type === it.type);
    if (!def) return null;
    const R = def.render;
    return <R item={it} api={apiFor(it)} />;
  };
  return (
    <div
      data-jk="board"
      className="relative overflow-hidden rounded-xl bg-canvas"
      style={{
        width: w,
        height: h,
        backgroundImage: 'radial-gradient(var(--pline) 1px, transparent 1px)',
        backgroundSize: '16px 16px',
      }}
    >
      <div className="absolute left-0 top-0" style={{ transform: `scale(${zoom})`, transformOrigin: '0 0' }}>
        {all
          .filter((it) => !it.parent && it.type === 'sticky' && stepsIn(childrenOf(store, it.id)).length)
          .map((p) => {
            const kids = stepsIn(childrenOf(store, p.id));
            const c = stickyColor({ color: p.data.color as string, colorSet: !!p.data.colorSet, by: p.by });
            return <StepConnector key={`l-${p.id}`} parent={p} children={kids} paper={c} folded={!!p.fold} />;
          })}
        {all
          .filter((it) => !(it.parent && store.getItem(it.parent.id)?.fold))
          .map((it) => (
            <div
              key={it.id}
              data-jk="board-item"
              data-id={it.id}
              className="absolute"
              style={{ left: it.x, top: it.y, width: it.w, height: it.h }}
              onPointerDown={() => setSelected(it.id)}
              onDoubleClick={() => setEditing(it.id)}
            >
              {render(it)}
            </div>
          ))}
        {all
          .filter(
            (p) =>
              p.type === 'sticky' &&
              !p.parent &&
              !p.fold &&
              p.data.size !== 'small' &&
              (selected === p.id || store.getItem(selected ?? '')?.parent?.id === p.id) &&
              !editing,
          )
          .map((p) => {
            const kids = stepsIn(childrenOf(store, p.id));
            const c = stickyColor({ color: p.data.color as string, colorSet: !!p.data.colorSet, by: p.by });
            return (
              <AddStep
                key={`a-${p.id}`}
                parent={p}
                count={kids.length}
                paper={c}
                onClick={() => {
                  const ops = addSubNoteOps(p, kids, newId());
                  run(ops, 'Add a step');
                  const add = ops[0];
                  if (add?.op === 'add') {
                    setSelected(add.item.id);
                    setEditing(add.item.id);
                  }
                }}
              />
            );
          })}
      </div>
    </div>
  );
}

const parentAt = (x: number, y: number, text: string, extra: Partial<StickyItem> = {}): StickyItem => ({
  id: 'p',
  type: 'sticky',
  x,
  y,
  w: 160,
  h: 112,
  by: 'you',
  data: { text },
  ...extra,
});
const steps = (p: Item, done: number, texts = ['subnote', 'subnote', 'subnote']): StickyItem[] =>
  texts.map((t, i) => ({
    id: `s${i}`,
    type: 'sticky',
    ...stackSlot(p, i),
    parent: { id: p.id, order: i },
    by: 'you',
    data: { text: t, size: 'small', done: i < done, color: p.data.color as string, colorSet: !!p.data.colorSet },
  }));
const world = (done: number, extra: Partial<StickyItem> = {}) => {
  const p = parentAt(40, 40, 'Note Master', extra);
  return [p, ...steps(p, done)];
};

const meta = {
  title: 'Items/Notes/Sub-notes',
  parameters: {
    // the app's look keeps the faint author tag (62%) and done text (55%): contrast is checked on the app, not here
    a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } },
    docs: {
      description: {
        component:
          'A sticky with sub-notes on the core stack layout: "0 of 3 done", the bar, the fold chevron, the connector line, Add a step and the drop slot.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** The reference image: "Note Master" with three checkbox sub-notes on a line, and a larger plain note. */
export const Reference: Story = {
  render: () => {
    const p = parentAt(28, 28, 'Note Master');
    const big: StickyItem = {
      id: 'big',
      type: 'sticky',
      x: 255,
      y: 28,
      w: 224,
      h: 157,
      by: 'you',
      data: { text: 'Best notes and subnotes' },
    };
    return <LocalBoard items={[p, ...steps(p, 0), big]} zoom={1.5} w={800} h={540} />;
  },
};

export const NoneDone: Story = { render: () => <LocalBoard items={world(0)} /> };
export const OneDone: Story = { render: () => <LocalBoard items={world(1)} /> };
export const AllDone: Story = { render: () => <LocalBoard items={world(3)} /> };
export const Folded: Story = { render: () => <LocalBoard items={world(1, { fold: true })} /> };
export const Colored: Story = {
  render: () => {
    const p = parentAt(40, 40, 'Launch checklist', {
      data: { text: 'Launch checklist', color: 'mint', colorSet: true },
    });
    const q: StickyItem = {
      id: 'q',
      type: 'sticky',
      x: 260,
      y: 40,
      w: 160,
      h: 112,
      by: 'jody',
      data: { text: 'Jody: venue research' },
    };
    const qs = steps(q, 2, ['Shortlist three', 'Ask for quotes']).map((s) => ({ ...s, id: `q${s.id}` }));
    return <LocalBoard items={[p, ...steps(p, 1, ['Write the post', 'Record a demo', 'Email the list']), q, ...qs]} />;
  },
};
export const Selected: Story = { render: () => <LocalBoard items={world(1)} selectedId="p" /> };

/** The parent while a sticky is dragged onto it (D-95): no ring on the task; the slot is drawn like connecting, with the seam line and the link pill above it, no text, and the steps from the slot down one place lower. */
export const DropTarget: Story = {
  render: () => {
    const p = parentAt(40, 40, 'Note Master');
    const kids = steps(p, 0, ['subnote']);
    return (
      <div className="relative h-[300px] w-[400px] rounded-xl bg-canvas">
        <StepConnector parent={p} children={kids} />
        <div className="absolute" style={{ left: p.x, top: p.y, width: p.w, height: p.h }}>
          <Sticky item={p} api={mockApi(p, { children: kids })} dropping />
        </div>
        {kids.map((k) => (
          <div key={k.id} className="absolute" style={{ left: k.x, top: k.y, width: k.w, height: k.h }}>
            <Sticky item={k} api={mockApi(k)} />
          </div>
        ))}
        <DropSlot rect={stackSlot(p, 1)} index={1} />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-jk-part="drop-seam"]')).not.toBeNull();
    await expect(canvasElement.querySelector('[data-jk-part="drop-pill"]')).not.toBeNull();
    await expect(canvasElement.querySelector('[data-jk="sticky"] [data-drop]')).not.toBeNull();
    await expect(canvasElement.querySelector('[data-jk="drop-slot"]')?.textContent).toBe('');
  },
};

/** The first step: the slot sits right under the task, with the wider gap above it. */
export const DropTargetFirstStep: Story = {
  render: () => {
    const p = parentAt(40, 40, 'Note Master');
    return (
      <div className="relative h-[240px] w-[400px] rounded-xl bg-canvas">
        <div className="absolute" style={{ left: p.x, top: p.y, width: p.w, height: p.h }}>
          <Sticky item={p} api={mockApi(p)} dropping />
        </div>
        <DropSlot rect={stackSlot(p, 0)} index={0} />
      </div>
    );
  },
};

/** The steps from the slot down shift one place (180 ms, off under reduced motion): the board marks them `data-step-shift="open"`. */
export const DropTargetShiftsSteps: Story = {
  render: () => {
    const p = parentAt(40, 40, 'Note Master');
    const kids = steps(p, 0, ['one', 'two', 'three']);
    return (
      <div className="relative h-[360px] w-[400px] rounded-xl bg-canvas">
        <StepConnector parent={p} children={kids} />
        <div className="absolute" style={{ left: p.x, top: p.y, width: p.w, height: p.h }}>
          <Sticky item={p} api={mockApi(p, { children: kids })} dropping />
        </div>
        {kids.map((k, i) => (
          <div
            key={k.id}
            data-jk="board-item"
            data-step-shift={i >= 1 ? 'open' : undefined}
            className="absolute"
            style={{ left: k.x, top: k.y, width: k.w, height: k.h }}
          >
            <Sticky item={k} api={mockApi(k)} />
          </div>
        ))}
        <DropSlot rect={stackSlot(p, 1)} index={1} />
      </div>
    );
  },
};

/** D-97: moving a subnote inside its own thread shows only an empty box: no line, no pill. */
export const ReorderInsideThread: Story = {
  render: () => {
    const p = parentAt(40, 40, 'Note Master');
    const kids = steps(p, 0, ['one', 'two']);
    return (
      <div className="relative h-[300px] w-[400px] rounded-xl bg-canvas">
        <StepConnector parent={p} children={kids} />
        <div className="absolute" style={{ left: p.x, top: p.y, width: p.w, height: p.h }}>
          <Sticky item={p} api={mockApi(p, { children: kids })} dropping />
        </div>
        {kids.map((k) => (
          <div key={k.id} className="absolute" style={{ left: k.x, top: k.y, width: k.w, height: k.h }}>
            <Sticky item={k} api={mockApi(k)} />
          </div>
        ))}
        <DropSlot rect={stackSlot(p, 1)} index={1} reorder />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-reorder]')).not.toBeNull();
    await expect(canvasElement.querySelector('.jk-join-seam, .jk-join-pill, .jk-join-slot')).toBeNull();
  },
};

/** Check a sub-note: the parent's rollup follows (local store). */
export const CheckUpdatesRollup: Story = {
  render: () => <LocalBoard items={world(0)} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('0 of 3 done')).toBeInTheDocument();
    const boxes = c.getAllByRole('checkbox', { name: 'Mark done' });
    await userEvent.click(boxes[0]!);
    await userEvent.click(boxes[2]!);
    await waitFor(() => expect(c.getByText('2 of 3 done')).toBeInTheDocument());
    await userEvent.click(c.getAllByRole('checkbox', { name: 'Mark not done' })[0]!);
    await waitFor(() => expect(c.getByText('1 of 3 done')).toBeInTheDocument());
  },
};

/** Enter in a sub-note adds the next one under it; Backspace in the empty one removes it. */
export const EnterAddsStep: Story = {
  render: () => <LocalBoard items={world(0)} editingId="s0" selectedId="s0" h={480} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const box = c.getByRole('textbox');
    await userEvent.type(box, ' one{Enter}');
    await waitFor(() => expect(c.getByText('0 of 4 done')).toBeInTheDocument());
    await waitFor(() => expect(c.getByRole('textbox')).toHaveFocus());
    await userEvent.keyboard('{Backspace}');
    await waitFor(() => expect(c.getByText('0 of 3 done')).toBeInTheDocument());
    await expect(c.getByDisplayValue('subnote one')).toBeInTheDocument();
  },
};

/** Fold hides the column and shows the stack behind the card; the chevron opens it again. */
export const FoldToggle: Story = {
  render: () => <LocalBoard items={world(1)} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Fold the steps away' }));
    await waitFor(() => expect(c.getByText('3 steps · 1 done')).toBeInTheDocument());
    await expect(c.queryAllByRole('checkbox')).toHaveLength(0);
    await userEvent.click(c.getByRole('button', { name: 'Show 3 steps' }));
    await waitFor(() => expect(c.getAllByRole('checkbox')).toHaveLength(3));
  },
};

/** Every def's seeded sample on one board. */
export const Samples: Story = {
  render: () => {
    const items = [...noteItems[0]!.sample('demo', { at: { x: 30, y: 30 } })];
    return <LocalBoard items={items} w={560} h={380} />;
  },
};
