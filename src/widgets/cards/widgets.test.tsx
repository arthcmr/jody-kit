import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { DropCtx, Item } from '../../board/core/types';
import { PARITY_TABLE } from '../../board/core/model';
import { mockApi } from '../../board/react/mockApi';
import { cardWidgets } from './widgets';

const byType = (t: string) => cardWidgets.find((w) => w.type === t)!;
const item = (type: string, data: Record<string, unknown>, extra: Partial<Item> = {}): Item => ({
  id: `${type}1`,
  type,
  x: 0,
  y: 0,
  w: 340,
  h: 440,
  data,
  ...extra,
});

describe('cardWidgets', () => {
  it('declares every type', () => {
    expect(cardWidgets.map((w) => w.type)).toEqual([
      'brief',
      'testcard',
      'conn',
      'slack',
      'note',
      'result',
      'link',
      'image',
      'voice',
      'pagethumb',
    ]);
  });
  it('has caps, minimums and kinds as in the app', () => {
    const caps = (t: string) => {
      const c = byType(t).caps;
      return typeof c === 'function' ? c(item(t, {})) : c;
    };
    expect(caps('brief').resize).toMatchObject({ min: { w: 260, h: 300 } });
    expect('rotate' in caps('brief')).toBe(false);
    expect(caps('brief').fold).toEqual({ height: 72, look: 'bar' });
    expect(caps('conn').resize).toMatchObject({ min: { w: 300, h: 160 }, autoHeight: true });
    expect(caps('slack').resize).toMatchObject({ min: { w: 300, h: 160 }, autoHeight: true });
    // C2: Slack and connector cards dock at 360; other cards at their own width (clamped)
    expect(caps('slack').dock).toEqual({ width: 360 });
    expect(caps('conn').dock).toEqual({ width: 360 });
    expect(caps('note').dock).toEqual({});
    expect(byType('link').kinds?.(item('link', {}))).toEqual(['card', 'link']);
    expect(byType('note').kinds?.(item('note', {}))).toEqual(['card', 'note']);
    expect(byType('image').kinds?.(item('image', {}))).toEqual(['card', 'image', 'media']);
    expect(byType('brief').parityCaps).toBe(PARITY_TABLE.testcard);
    expect(byType('conn').parityCaps).toBe(PARITY_TABLE.conn);
  });
  it('brief accepts a dropped note as a row and removes the note', () => {
    const c = byType('brief').caps;
    const caps = typeof c === 'function' ? c(item('brief', {})) : c;
    const target = item('brief', { items: [{ id: 'x', title: 'Old' }] });
    const note = item('note', { text: 'Call Maya\nmore' }, { id: 'n1' });
    const ctx = {
      target,
      kindsOf: (i: Item) => (i.type === 'note' ? ['card', 'note'] : ['card']),
    } as unknown as DropCtx;
    expect(caps.drop!.accepts([note], ctx)).toBe(true);
    expect(caps.drop!.accepts([item('link', {})], ctx)).toBe(false);
    const ops = caps.drop!.drop([note], { x: 0, y: 0 }, ctx);
    expect(ops[0]).toMatchObject({ op: 'patch', id: target.id });
    expect((ops[0] as unknown as { data: { items: { title: string }[] } }).data.items.map((i) => i.title)).toEqual([
      'Old',
      'Call Maya',
    ]);
    expect(ops[1]).toEqual({ op: 'remove', id: 'n1' });
  });
  it('every def renders its own sample data and has a seeded sample', () => {
    for (const w of cardWidgets) {
      const a = w.sample(3);
      expect(w.sample(3)).toEqual(a);
      const it = item(w.type, a);
      const Render = w.render;
      const { container, unmount } = render(<Render item={it} api={mockApi(it)} />);
      expect(container.firstElementChild).not.toBeNull();
      unmount();
    }
  });
  it('renders empty data without crashing', () => {
    for (const w of cardWidgets) {
      const it = item(w.type, {});
      const Render = w.render;
      const { unmount } = render(<Render item={it} api={mockApi(it)} />);
      unmount();
    }
  });
  it('legacy testcard shows the classic three rows; folded brief is the bar', () => {
    const it = item('testcard', {});
    const Render = byType('testcard').render;
    const { rerender } = render(<Render item={it} api={mockApi(it)} />);
    expect(screen.getByText('Budget sign-off')).toBeInTheDocument();
    const f = { ...it, fold: true };
    rerender(<Render item={f} api={mockApi(f)} />);
    expect(screen.getByRole('button', { name: 'Open' })).toHaveAttribute('aria-expanded', 'false');
  });
});
