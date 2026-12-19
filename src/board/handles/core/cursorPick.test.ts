import { describe, expect, it } from 'vitest';
import { geoOf, type HandleCtx } from './geometry';
import { pickCursor, resizeSpec, rotateSpec, type CursorInput } from './cursorPick';

const ctx = (look: Record<string, string | number | boolean> = {}): HandleCtx => ({ look, zoom: 1, kv: () => 0 });
const g = geoOf('a', 'card', 0, 0, 200, 100, { R: 20, z: 1 });
const base: CursorInput = {
  tool: 'select',
  phase: 'hover',
  over: { kind: 'none' },
  px: 0,
  py: 0,
  modifiers: { shift: false, alt: false, meta: false, space: false },
  holding: false,
  far: false,
  touch: false,
};
const pick = (i: Partial<CursorInput>, look = {}) => pickCursor({ ...base, ...i }, ctx(look));

describe('pickCursor', () => {
  it('touch sets no cursor', () => {
    expect(pick({ touch: true, over: { kind: 'body' } })).toBeNull();
  });
  it('panning and the hand tool use the hands', () => {
    expect(pick({ phase: 'pan' })?.name).toBe('grab');
    expect(pick({ tool: 'pan' })?.name).toBe('open');
    expect(pick({ modifiers: { ...base.modifiers, space: true } })?.name).toBe('open');
  });
  it('creation tools use the crosshair or the text cursor', () => {
    expect(pick({ tool: 'sticky' })).toMatchObject({ kind: 'keyword', value: 'crosshair', force: true });
    expect(pick({ tool: 'text' })?.name).toBe('text');
    expect(pick({ phase: 'wire' })?.name).toBe('crosshair');
  });
  it('a side or corner zone gives the resize arrow, forced', () => {
    const c = pick({ over: { kind: 'zone', zone: 'e', g } });
    expect(c).toMatchObject({ kind: 'glyph', name: 'resize', force: true });
  });
  it('the body gives the open hand (soft), copy with Option, the arrow when far', () => {
    expect(pick({ over: { kind: 'body' } })).toMatchObject({ name: 'open', force: false });
    expect(pick({ over: { kind: 'body' }, modifiers: { ...base.modifiers, alt: true } })?.name).toBe('copy');
    expect(pick({ over: { kind: 'body' }, far: true })?.name).toBe('arrow');
    expect(pick({ over: { kind: 'body' } }, { grabCursor: false })?.name).toBe('arrow');
  });
  it('holding or dragging a card gives the closed hand', () => {
    expect(pick({ phase: 'drag' })?.name).toBe('grab');
    expect(pick({ phase: 'press', over: { kind: 'body' } })?.name).toBe('grab');
    expect(pick({ holding: true, over: { kind: 'body' } })?.name).toBe('grab');
  });
  it('a seam resizes across; with Cmd it points (the click breaks the link)', () => {
    expect(pick({ over: { kind: 'seam', axis: 'row' } })).toMatchObject({ name: 'resize', spec: ['resizeEw', 0, 0] });
    expect(pick({ over: { kind: 'seam', axis: 'col' } })).toMatchObject({ spec: ['resizeNs', 0, 0] });
    expect(pick({ over: { kind: 'seam', axis: 'row' }, modifiers: { ...base.modifiers, meta: true } })?.name).toBe(
      'link',
    );
  });
  it('resizing and rotating keep their cursors for the whole gesture', () => {
    expect(pick({ phase: 'resize', over: { kind: 'zone', zone: 'se', g } })?.name).toBe('resize');
    expect(pick({ phase: 'split', over: { kind: 'seam', axis: 'row' } })?.name).toBe('resize');
    expect(pick({ phase: 'rotate', over: { kind: 'rotate', g } })?.name).toBe('rotate');
  });
  it('nothing under the pointer: the soft arrow', () => {
    expect(pick({})).toMatchObject({ name: 'arrow', force: false });
    expect(pick({ phase: 'band' })).toMatchObject({ name: 'arrow', force: true });
  });
});

describe('specs', () => {
  it('resizeSpec turns the arrow with the card', () => {
    const turned = { ...g, rot: 30 };
    expect(resizeSpec('e', turned, 0, 0, ctx({ curve: false }))).toEqual(['resizeEw', 30, 0]);
  });
  it('resizeSpec uses the one-way arrows when dir is not both', () => {
    expect(resizeSpec('e', g, 0, 0, ctx({ dir: 'one', point: 'out', curve: false }))[0]).toBe('resizeInW');
  });
  it('rotateSpec picks the quadrant of the pointer', () => {
    expect(rotateSpec(g, 210, -10)[0]).toBe('rotateNe');
    expect(rotateSpec(g, -10, 110)[0]).toBe('rotateSw');
  });
});
