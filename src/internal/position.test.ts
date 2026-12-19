import { describe, expect, it } from 'vitest';
import { computePosition, parsePlacement } from './position';

const viewport = { width: 1000, height: 800 };
const anchor = { left: 100, top: 100, right: 200, bottom: 130 };

describe('computePosition', () => {
  it('places below the anchor, aligned to its start, with the offset', () => {
    const r = computePosition({ anchor, size: { width: 240, height: 200 }, viewport, offset: 6 });
    expect(r).toMatchObject({ left: 100, top: 136, placement: 'bottom-start', side: 'bottom' });
    expect(r.maxHeight).toBe(800 - 130 - 6 - 8);
  });
  it('flips above when it does not fit below and there is more room above', () => {
    const low = { left: 100, top: 700, right: 200, bottom: 730 };
    const r = computePosition({ anchor: low, size: { width: 240, height: 200 }, viewport, offset: 4 });
    expect(r.side).toBe('top');
    expect(r.top).toBe(700 - 4 - 200);
  });
  it('does not flip when flip is false', () => {
    const low = { left: 100, top: 700, right: 200, bottom: 730 };
    const r = computePosition({ anchor: low, size: { width: 240, height: 200 }, viewport, flip: false });
    expect(r.side).toBe('bottom');
  });
  it('swaps start to end alignment near the right edge', () => {
    const right = { left: 900, top: 100, right: 980, bottom: 130 };
    const r = computePosition({ anchor: right, size: { width: 240, height: 100 }, viewport });
    expect(r.placement).toBe('bottom-end');
    expect(r.left).toBe(980 - 240);
  });
  it('shifts inside the viewport margin when nothing else fits', () => {
    const r = computePosition({
      anchor: { left: 0, top: 10, right: 10, bottom: 20 },
      size: { width: 400, height: 50 },
      viewport: { width: 300, height: 800 },
      placement: 'bottom-center' as never,
    });
    expect(r.left).toBe(8);
  });
  it('places on the right side and clamps vertically', () => {
    const r = computePosition({
      anchor: { left: 100, top: 780, right: 200, bottom: 790 },
      size: { width: 200, height: 100 },
      viewport,
      placement: 'right-start',
      offset: 2,
    });
    expect(r.side).toBe('right');
    expect(r.left).toBe(202);
    expect(r.top).toBe(800 - 100 - 8);
  });
  it('flips from right to left near the right edge', () => {
    const r = computePosition({
      anchor: { left: 850, top: 100, right: 950, bottom: 130 },
      size: { width: 200, height: 100 },
      viewport,
      placement: 'right-start',
    });
    expect(r.side).toBe('left');
    expect(r.left).toBe(850 - 6 - 200);
  });
  it('treats a zero-size rect as a point (context menus) and clamps to the viewport', () => {
    const r = computePosition({
      anchor: { left: 990, top: 790, right: 990, bottom: 790 },
      size: { width: 200, height: 150 },
      viewport,
      offset: 0,
    });
    expect(r.left).toBeLessThanOrEqual(1000 - 200 - 8);
    expect(r.top).toBeLessThanOrEqual(800 - 150);
    expect(r.top).toBeGreaterThanOrEqual(8);
  });
  it('parses placements', () => {
    expect(parsePlacement('top')).toEqual({ side: 'top', align: 'center' });
    expect(parsePlacement('left-end')).toEqual({ side: 'left', align: 'end' });
  });
});
