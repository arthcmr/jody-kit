import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Item, Op } from '../../board/core/types';
import { mockApi } from '../../board/react/mockApi';
import { stackSlot } from '../../board/core/layout/stack';
import { Sticky } from './Sticky';
import { StickyBar } from './StickyBar';
import { stickyFormat } from './stickyBarFor';
import { TextItem } from './TextItem';
import type { StickyItem, TextItemModel } from './types';

const main = (data: StickyItem['data'] = {}, extra: Partial<StickyItem> = {}): StickyItem => ({
  id: 'p',
  type: 'sticky',
  x: 0,
  y: 0,
  w: 160,
  h: 112,
  by: 'you',
  data: { text: 'Note Master', ...data },
  ...extra,
});
const sub = (id: string, order: number, done = false): StickyItem => ({
  id,
  type: 'sticky',
  ...stackSlot(main(), order),
  parent: { id: 'p', order },
  data: { text: `step ${id}`, size: 'small', done },
});

describe('Sticky', () => {
  it('shows the author tag, the text, and no footer without steps', () => {
    render(<Sticky item={main({}, { by: 'jody' })} api={mockApi(main({}, { by: 'jody' }))} />);
    expect(screen.getByText('Jody')).toBeInTheDocument();
    expect(screen.getByText('Note Master')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('D-95: no "You" tag on the owner\'s sticky; Jody and a source keep theirs', () => {
    const { container, rerender } = render(
      <Sticky item={main({}, { by: 'you' })} api={mockApi(main({}, { by: 'you' }))} />,
    );
    expect(container.querySelector('[data-jk-part="tag"]')).toBeNull();
    expect(screen.queryByText('You')).toBeNull();
    const slack = main({ src: 'Slack' }, { by: 'you' });
    rerender(<Sticky item={slack} api={mockApi(slack)} />);
    expect(container.querySelector('[data-jk-part="tag"]')).toHaveTextContent('Slack');
  });

  it('D-95: a sized-up sticky keeps its text size and draws no scaled face; a drop target draws no ring', () => {
    const tall = main({}, { h: 224 });
    const { container, rerender } = render(<Sticky item={tall} api={mockApi(tall)} />);
    expect(container.querySelector('[data-jk-part="face"]')).toBeNull();
    const size = (el: Element) => (el as HTMLElement).style.fontSize;
    const short = main({}, { h: 112 });
    const a = size(container.querySelector('[data-jk-part="text"]')!);
    rerender(<Sticky item={short} api={mockApi(short)} dropping />);
    expect(size(container.querySelector('[data-jk-part="text"]')!)).toBe(a);
    expect(container.querySelector('[data-jk-part="paper"]')).toHaveAttribute('data-drop');
  });

  it('with sub-notes: "{done} of {total} done", the bar, and the fold chevron', async () => {
    const it0 = main();
    const kids = [sub('a', 0, true), sub('b', 1), sub('c', 2)];
    const onOps = vi.fn();
    render(<Sticky item={it0} api={mockApi(it0, { children: kids, onOps })} />);
    expect(screen.getByText('1 of 3 done')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    await userEvent.click(screen.getByRole('button', { name: 'Fold the steps away' }));
    const [ops] = onOps.mock.calls[0] as [Op[]];
    expect(ops[0]).toEqual({ op: 'patch', id: 'p', set: { fold: true } });
  });

  it('folded: the label counts steps and the button shows them again', () => {
    const it0 = main({}, { fold: true });
    render(<Sticky item={it0} api={mockApi(it0, { children: [sub('a', 0), sub('b', 1)] })} />);
    expect(screen.getByText('2 steps · 0 done')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show 2 steps' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('the editor commits through api.update on blur, and on Escape', async () => {
    const it0 = main();
    const onChange = vi.fn();
    const onEditing = vi.fn();
    const { unmount } = render(<Sticky item={it0} api={mockApi(it0, { editing: true, onChange, onEditing })} />);
    const box = screen.getByRole('textbox');
    expect(box).toHaveFocus();
    await userEvent.clear(box);
    await userEvent.type(box, 'Plan the offsite{Escape}');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]![0].data.text).toBe('Plan the offsite');
    expect(onEditing).toHaveBeenCalledWith(false);
    unmount();
    await act(async () => {});
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('an empty new sticky is removed when the edit ends', async () => {
    const it0 = main({ text: '' });
    const onRemove = vi.fn();
    render(<Sticky item={it0} api={mockApi(it0, { editing: true, onRemove })} />);
    await userEvent.type(screen.getByRole('textbox'), '{Enter}');
    expect(onRemove).toHaveBeenCalled();
  });

  it('done: Mark done fades it, Undo brings it back', async () => {
    const it0 = main();
    const onChange = vi.fn();
    const { rerender } = render(<Sticky item={it0} api={mockApi(it0, { onChange })} />);
    await userEvent.click(screen.getByRole('button', { name: 'Mark done' }));
    expect(onChange.mock.calls[0]![0].data.faded).toBe(true);
    const faded = main({ faded: true });
    rerender(<Sticky item={faded} api={mockApi(faded, { onChange })} />);
    expect(document.querySelector('[data-card="sticky"]')).toHaveAttribute('data-faded');
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onChange.mock.calls[1]![0].data).toMatchObject({ faded: false, shy: false });
  });

  it('app actions show only with a handler', async () => {
    const it0 = main();
    const onAction = vi.fn();
    const { rerender } = render(<Sticky item={it0} api={mockApi(it0)} />);
    expect(screen.queryByRole('button', { name: 'Focus' })).toBeNull();
    rerender(<Sticky item={it0} api={mockApi(it0)} onAction={onAction} />);
    await userEvent.click(screen.getByRole('button', { name: 'Focus' }));
    expect(onAction).toHaveBeenCalledWith('focus', it0);
  });
});

describe('SubNote', () => {
  it('a step renders a checkbox that toggles done', async () => {
    const s = sub('a', 0);
    const onChange = vi.fn();
    render(<Sticky item={s} api={mockApi(s, { onChange })} />);
    const box = screen.getByRole('checkbox', { name: 'Mark done' });
    expect(box).toHaveAttribute('aria-checked', 'false');
    await userEvent.click(box);
    expect(onChange.mock.calls[0]![0].data.done).toBe(true);
  });

  it('Enter in a step commits and adds the next one after it', async () => {
    const s = sub('a', 0);
    const parent = main();
    const siblings: Item[] = [s, sub('b', 1)];
    const onOps = vi.fn();
    const editItem = vi.fn();
    const api = {
      ...mockApi(s, { editing: true, onOps, onChange: vi.fn() }),
      parentItem: parent,
      siblings,
      editItem,
      newId: () => 'new1',
    };
    render(<Sticky item={s} api={api} />);
    await userEvent.type(screen.getByRole('textbox'), ' done{Enter}');
    const [ops, label] = onOps.mock.calls[0] as [Op[], string];
    expect(label).toBe('Add a step');
    expect(ops[0]).toMatchObject({ op: 'add', item: { id: 'new1', parent: { id: 'p', order: 1 } } });
    expect(editItem).toHaveBeenCalledWith('new1');
  });

  it('Backspace in an empty step removes it and moves the editor up', async () => {
    const s: StickyItem = { ...sub('b', 1), data: { text: '', size: 'small' } };
    const parent = main();
    const onOps = vi.fn();
    const editItem = vi.fn();
    const api = { ...mockApi(s, { editing: true, onOps }), parentItem: parent, siblings: [sub('a', 0), s], editItem };
    render(<Sticky item={s} api={api} />);
    await userEvent.type(screen.getByRole('textbox'), '{Backspace}');
    const [ops] = onOps.mock.calls[0] as [Op[]];
    expect(ops[0]).toEqual({ op: 'remove', id: 'b' });
    expect(editItem).toHaveBeenCalledWith('a');
  });
});

describe('StickyBar', () => {
  it('format toggles and menus write patches', async () => {
    const onChange = vi.fn();
    const v = stickyFormat(main());
    render(<StickyBar value={v} onChange={onChange} canHoldSteps onAddStep={() => {}} onSize={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Bold' }));
    expect(onChange).toHaveBeenLastCalledWith({ bold: true });
    await userEvent.click(screen.getByRole('button', { name: 'Strikethrough' }));
    expect(onChange).toHaveBeenLastCalledWith({ strike: true });
    await userEvent.click(screen.getByRole('button', { name: 'Bullets' }));
    expect(onChange).toHaveBeenLastCalledWith({ list: true });
    await userEvent.click(screen.getByRole('button', { name: 'Font' }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Serif' }));
    expect(onChange).toHaveBeenLastCalledWith({ font: 'serif' });
    await userEvent.click(screen.getByRole('button', { name: /^Text size/ }));
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Text size in pixels' }), '30{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({ fs: 30 });
    await userEvent.click(screen.getByRole('button', { name: 'Colour' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Green' }));
    expect(onChange).toHaveBeenLastCalledWith({ color: 'mint', colorSet: true });
    await userEvent.click(screen.getByRole('button', { name: 'Link' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Link' }), 'example.org{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({ href: 'https://example.org/' });
  });

  it('a step has Take out instead of the card size; Small is off with steps', () => {
    const { rerender } = render(
      <StickyBar value={stickyFormat(sub('a', 0))} onChange={() => {}} kind="step" onTakeOut={() => {}} />,
    );
    expect(screen.queryByRole('radiogroup', { name: 'Card size' })).toBeNull();
    expect(screen.getByRole('button', { name: /Take out/ })).toBeInTheDocument();
    rerender(<StickyBar value={stickyFormat(main())} onChange={() => {}} hasSteps onSize={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Small' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Main' })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('TextItem', () => {
  it('edits and commits plain text', async () => {
    const t: TextItemModel = { id: 't', type: 'text', x: 0, y: 0, w: 220, h: 32, data: { text: 'Hello' } };
    const onChange = vi.fn();
    render(<TextItem item={t} api={mockApi(t, { editing: true, onChange })} />);
    await userEvent.type(screen.getByRole('textbox'), '{End} there{Enter}');
    expect(onChange.mock.calls[0]![0].data.text).toBe('Hello there');
  });
});
