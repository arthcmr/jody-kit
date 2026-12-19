import { describe, expect, it, vi } from 'vitest';
import type { MenuActionEntry } from '../../overlays';
import { widgetMenuItems, type WidgetMenuCtx } from './widgetMenu';

const all = (extra: Partial<WidgetMenuCtx> = {}): WidgetMenuCtx => ({
  onRefresh: vi.fn(),
  onSettings: vi.fn(),
  onDetails: vi.fn(),
  onDock: vi.fn(),
  onFloat: vi.fn(),
  onRemove: vi.fn(),
  ...extra,
});
const rows = (ctx: WidgetMenuCtx) => widgetMenuItems(ctx) as MenuActionEntry[];

describe('widgetMenuItems', () => {
  it('lists WidgetMenu.jsx rows in order, with dock when floating', () => {
    expect(rows(all()).map((r) => r.label)).toEqual(['Refresh', 'Settings', 'Details', 'Dock to a sidebar', 'Remove']);
  });

  it('offers Float on the board when docked', () => {
    expect(rows(all({ docked: true })).map((r) => r.id)).toEqual(['refresh', 'settings', 'details', 'float', 'remove']);
  });

  it('drops the dock row when docking is off', () => {
    expect(rows(all({ canDock: false })).map((r) => r.id)).toEqual(['refresh', 'settings', 'details', 'remove']);
  });

  it('marks Remove as danger and wires handlers', () => {
    const ctx = all();
    const r = rows(ctx);
    expect(r.at(-1)!.danger).toBe(true);
    r.find((x) => x.id === 'dock')!.onSelect!();
    expect(ctx.onDock).toHaveBeenCalledWith('right');
    r[0]!.onSelect!();
    expect(ctx.onRefresh).toHaveBeenCalled();
  });

  it('skips rows without a handler and takes labels', () => {
    expect(rows({ onRemove: () => {}, labels: { remove: 'Delete' } }).map((r) => r.label)).toEqual(['Delete']);
  });
});
