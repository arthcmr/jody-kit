// Port of jody-app items/stickyActionList.test.js (node --test), plus the flag switch.
import { describe, expect, it } from 'vitest';
import { stickyActions } from './stickyActionList';

const keys = (o: { faded?: boolean; task?: string }, q: string | null, planZones?: boolean) =>
  stickyActions(o, q, { planZones }).map((a) => a.key);

describe('stickyActions', () => {
  it('a sticky offers what its quadrant calls for', () => {
    expect(keys({}, 'now')).toEqual(['done', 'focus']);
    expect(keys({}, 'inbox')).toEqual(['done', 'focus']);
    expect(keys({}, 'jody')).toEqual(['done', 'progress']);
    expect(keys({}, null)).toEqual(['done', 'focus', 'ask']); // Focus board: Ask Jody stays
    expect(keys({}, 'delegate')).toEqual(['done', 'delegate']);
    expect(keys({}, 'later')).toEqual(['done', 'block']);
    expect(keys({}, 'eliminate')).toEqual(['done', 'archive']);
  });

  it('done stickies offer undo, stickies with a task open it', () => {
    expect(keys({ faded: true }, 'now')).toEqual(['undo']);
    expect(keys({ task: 's1' }, 'delegate')).toEqual(['done', 'open']);
  });

  it('without plan zones, plan cards keep Ask Jody', () => {
    expect(keys({}, 'later', false)).toEqual(['done', 'block', 'ask']);
    expect(keys({}, 'now', false)).toEqual(['done', 'focus', 'ask']);
  });

  it('marks the main action and names the check glyph', () => {
    const a = stickyActions({}, null);
    expect(a[0]).toMatchObject({ key: 'done', aria: 'Mark done' });
    expect(a.find((x) => x.main)?.key).toBe('focus');
  });
});
