import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DropCtx, Item } from '../../board/core/types';
import { DEFAULT_SETTINGS } from '../../board/core/model/settings';
import { mockApi } from '../../board/react/mockApi';
import { RENDERER_NAMES } from './recipe';
import {
  checklistWidget,
  createDataWidgets,
  dataWidgetCaps,
  dataWidgetParityCaps,
  dataWidgets,
  filesWidget,
  inboxWidget,
  kindOfItem,
  linksWidget,
  type DataWidgetItem,
} from './boardDefs';
import { sampleWidgetData } from './samples';

const it_ = (type: string, data: Record<string, unknown>, extra: Partial<Item> = {}): Item => ({
  id: `${type}-1`,
  type,
  x: 0,
  y: 0,
  w: 200,
  h: 100,
  data,
  ...extra,
});
const widget = (kind: string, data: Record<string, unknown> = {}): DataWidgetItem =>
  ({ id: 'w1', type: `widget-${kind}`, x: 0, y: 0, w: 340, h: 300, data: { ...data } }) as DataWidgetItem;
const KINDS: Record<string, string[]> = {
  sticky: ['card', 'note'],
  link: ['card', 'link'],
  media: ['card', 'file'],
  image: ['card'],
};
const ctx = (target: Item): DropCtx => ({
  target,
  getItem: () => undefined,
  childrenOf: () => [],
  kindsOf: (i) => KINDS[i.type] || ['card'],
  camera: { x: 0, y: 0, z: 1 },
  settings: DEFAULT_SETTINGS,
});
let n = 0;
const newId = () => `r${++n}`;

describe('declarations', () => {
  it('has the generic widget and one type per renderer, each with a sample', () => {
    expect(dataWidgets.map((d) => d.type)).toEqual([
      'widget',
      ...RENDERER_NAMES.map((k) => `widget-${k}`),
      'table',
      'viz',
    ]);
    for (const d of dataWidgets) {
      const s = d.sample(1);
      expect(s.w).toBeGreaterThan(200);
      expect(s.data).toEqual(d.sample(1).data);
    }
    expect(inboxWidget.sample(1).data.kind).toBe('inbox');
  });

  it('samples are seeded and filled', () => {
    expect(sampleWidgetData('inbox', 'a')).toEqual(sampleWidgetData('inbox', 'a'));
    expect(sampleWidgetData('inbox', 'a')).not.toEqual(sampleWidgetData('inbox', 'b'));
    for (const k of RENDERER_NAMES) expect(sampleWidgetData(k).status).toBe('ok');
  });

  it('caps: card preset at 220 by 140, header fold, unlimited tabs, dock', () => {
    const c = dataWidgetCaps(widget('note'));
    expect(c.resize).toMatchObject({ min: { w: 220, h: 140 } });
    expect(c.fold).toEqual({ height: 58, look: 'header' });
    expect(c.tabs).toEqual({ max: Infinity });
    expect(c.dock).toBeTruthy();
    expect(c.drop).toBeUndefined();
  });

  it('parity caps follow PARITY_TABLE.widget; only Files takes drops', () => {
    expect(dataWidgetParityCaps(widget('note')).dock).toEqual({}); // D-97: its own width in a sidebar
    expect(dataWidgetParityCaps(widget('note')).drop).toBeUndefined();
    expect(dataWidgetParityCaps(widget('files')).drop).toBeDefined();
  });

  it('reads the kind from data or the type', () => {
    expect(kindOfItem({ type: 'widget', data: { kind: 'kpi' } })).toBe('kpi');
    expect(kindOfItem({ type: 'widget-kpi', data: {} })).toBe('kpi');
  });
});

describe('drop conversions', () => {
  const capsOf = (d: typeof filesWidget, item: DataWidgetItem) =>
    typeof d.caps === 'function' ? d.caps(item) : d.caps;

  it('Files: link and media cards become file rows and leave the board', () => {
    const w = widget('files', { added: [] });
    const drop = createDataWidgets({ newId, now: () => 5 })[0]!.caps as (
      i: DataWidgetItem,
    ) => ReturnType<typeof dataWidgetCaps>;
    const target = drop(w).drop!;
    const link = it_('link', { url: 'https://docs.google.com/spreadsheets/d/1', title: 'Budget', titleSet: true });
    const media = it_('media', { fileId: 'f1', name: 'Logo.png', kind: 'image' }, { id: 'media-1' });
    expect(target.accepts([link, media], ctx(w))).toBe(true);
    expect(target.accepts([it_('sticky', { text: 'x' })], ctx(w))).toBe(false);
    const ops = target.drop([link, media], { x: 0, y: 0 }, ctx(w));
    expect(ops[0]).toMatchObject({
      op: 'patch',
      id: 'w1',
      data: {
        added: [
          { src: 'link', title: 'Budget', kind: 'sheet', at: 5 },
          { src: 'media', title: 'Logo.png' },
        ],
      },
    });
    expect(ops.slice(1)).toEqual([
      { op: 'remove', id: 'link-1' },
      { op: 'remove', id: 'media-1' },
    ]);
  });

  it('Checklist and List: notes become rows', () => {
    const w = widget('checklist', { items: [{ id: 'a', label: 'Old', done: true }] });
    const target = capsOf(checklistWidget, w).drop!;
    const note = it_('sticky', { text: 'Call the bank' });
    expect(target.accepts([note], ctx(w))).toBe(true);
    expect(target.accepts([it_('link', { url: 'https://example.org' })], ctx(w))).toBe(false);
    const ops = target.drop([note], { x: 0, y: 0 }, ctx(w));
    expect(ops[0]).toMatchObject({
      op: 'patch',
      data: { items: [{ id: 'a' }, { label: 'Call the bank', done: false }] },
    });
    expect(ops[1]).toEqual({ op: 'remove', id: 'sticky-1' });
    const list = widget('list');
    const lops = capsOf(checklistWidget, list).drop!.drop([note], { x: 0, y: 0 }, ctx(list));
    expect(lops[0]).toMatchObject({ data: { items: [{ title: 'Call the bank' }] } });
  });

  it('Links: link cards become rows; empty notes are skipped', () => {
    const w = widget('links');
    const target = capsOf(linksWidget, w).drop!;
    const ops = target.drop(
      [it_('link', { url: 'https://example.org/a', og: { title: 'A page' } })],
      { x: 0, y: 0 },
      ctx(w),
    );
    expect(ops[0]).toMatchObject({ data: { links: [{ url: 'https://example.org/a', title: 'A page' }] } });
    const cl = widget('checklist');
    expect(capsOf(checklistWidget, cl).drop!.drop([it_('sticky', { text: '  ' })], { x: 0, y: 0 }, ctx(cl))).toEqual(
      [],
    );
  });
});

describe('render adapter', () => {
  const Render = checklistWidget.render;
  it('maps rename, fold, remove and toggles to the item api', async () => {
    const onChange = vi.fn();
    const onRemove = vi.fn();
    const item = { ...widget('checklist', checklistWidget.sample(3).data), id: 'w1' } as DataWidgetItem;
    render(<Render item={item} api={mockApi(item, { onChange, onRemove, caps: { dock: { width: 420 } } })} />);
    await userEvent.click(screen.getByRole('button', { name: 'Collapse' }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ fold: true }));
    await userEvent.click(screen.getAllByRole('checkbox')[0]!);
    const next = onChange.mock.lastCall![0] as DataWidgetItem;
    const view = (next.data.data!.view as { items: { done: boolean }[] }).items;
    expect(view[0]!.done).toBe(!(item.data.data!.view as { items: { done: boolean }[] }).items[0]!.done);
    await userEvent.click(screen.getByRole('button', { name: 'This week' }));
    const input = screen.getByRole('textbox');
    await userEvent.clear(input);
    await userEvent.type(input, 'Now{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ title: 'Now' }) }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'This week menu' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Remove' }));
    expect(onRemove).toHaveBeenCalled();
  });

  it('forwards host actions', async () => {
    const onAction = vi.fn();
    const defs = createDataWidgets({ onAction });
    const R = defs.find((d) => d.type === 'widget-inbox')!.render;
    const item = { ...widget('inbox', inboxWidget.sample(2).data) } as DataWidgetItem;
    render(<R item={item} api={mockApi(item)} />);
    await userEvent.click(screen.getAllByRole('button', { name: 'Put on board' })[0]!);
    expect(onAction.mock.lastCall![0]).toMatchObject({ name: 'putOnBoard' });
  });
});
