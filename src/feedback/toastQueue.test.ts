import { describe, expect, it, vi } from 'vitest';
import { createToaster, defaultDuration, toast, defaultToaster } from './toastQueue';
import { fakeClock } from './testClock';

describe('createToaster', () => {
  it('adds a toast with defaults and returns its id', () => {
    const tt = createToaster({ clock: fakeClock() });
    const id = tt.toast('Saved');
    expect(tt.getToasts()).toEqual([expect.objectContaining({ id, title: 'Saved', tone: 'default', duration: 5200 })]);
  });

  it('takes options, tone helpers and a longer default with an action', () => {
    const tt = createToaster({ clock: fakeClock() });
    tt.error({ title: 'Nope', body: 'Try again' });
    tt.success('Done');
    tt.info('FYI');
    tt.toast({ title: 'Deleted', action: { label: 'Undo', onClick: () => {} } });
    // max 3 visible: the fourth waits
    expect(tt.getToasts().map((x) => x.tone)).toEqual(['error', 'success', 'info']);
    expect(defaultDuration(true)).toBe(8000);
    expect(defaultDuration(false)).toBe(5200);
  });

  it('auto-dismisses after the duration', () => {
    const c = fakeClock();
    const tt = createToaster({ clock: c });
    const onDismiss = vi.fn();
    tt.toast({ title: 'a', duration: 1000, onDismiss });
    c.advance(999);
    expect(tt.getToasts()).toHaveLength(1);
    c.advance(1);
    expect(tt.getToasts()).toHaveLength(0);
    expect(onDismiss).toHaveBeenCalledWith('timeout');
  });

  it('keeps a toast with Infinity and sets no timer', () => {
    const c = fakeClock();
    const tt = createToaster({ clock: c });
    tt.toast({ title: 'sticky', duration: Infinity });
    expect(c.pending()).toBe(0);
    c.advance(10 * 60 * 1000);
    expect(tt.getToasts()).toHaveLength(1);
  });

  it('queues beyond max and starts the timer only when a toast becomes visible', () => {
    const c = fakeClock();
    const tt = createToaster({ clock: c, max: 2 });
    const a = tt.toast({ title: 'a', duration: 1000 });
    tt.toast({ title: 'b', duration: 5000 });
    tt.toast({ title: 'c', duration: 1000 });
    expect(tt.getToasts().map((x) => x.title)).toEqual(['a', 'b']);
    expect(tt.getPending()).toBe(1);
    c.advance(1000); // a leaves, c becomes visible and starts its own 1000 ms
    expect(tt.getToasts().map((x) => x.title)).toEqual(['b', 'c']);
    expect(tt.getPending()).toBe(0);
    c.advance(999);
    expect(tt.getToasts().map((x) => x.title)).toEqual(['b', 'c']);
    c.advance(1);
    expect(tt.getToasts().map((x) => x.title)).toEqual(['b']);
    tt.dismiss(a); // already gone: no throw
  });

  it('pauses and resumes with the time that was left', () => {
    const c = fakeClock();
    const tt = createToaster({ clock: c });
    tt.toast({ title: 'a', duration: 1000 });
    c.advance(400);
    tt.pause();
    expect(c.pending()).toBe(0);
    c.advance(60_000);
    expect(tt.getToasts()).toHaveLength(1);
    tt.resume();
    c.advance(599);
    expect(tt.getToasts()).toHaveLength(1);
    c.advance(1);
    expect(tt.getToasts()).toHaveLength(0);
  });

  it('a toast added while paused waits for resume', () => {
    const c = fakeClock();
    const tt = createToaster({ clock: c });
    tt.pause();
    tt.toast({ title: 'a', duration: 500 });
    c.advance(5000);
    expect(tt.getToasts()).toHaveLength(1);
    tt.resume();
    c.advance(500);
    expect(tt.getToasts()).toHaveLength(0);
  });

  it('updates in place when the id repeats and restarts the timer', () => {
    const c = fakeClock();
    const tt = createToaster({ clock: c });
    const onDismiss = vi.fn();
    tt.toast({ id: 'save', title: 'Saving', duration: 1000, onDismiss });
    c.advance(900);
    tt.success({ id: 'save', title: 'Saved', duration: 1000 });
    expect(tt.getToasts()).toHaveLength(1);
    expect(tt.getToasts()[0]).toMatchObject({ title: 'Saved', tone: 'success' });
    expect(onDismiss).toHaveBeenCalledWith('replaced');
    c.advance(900);
    expect(tt.getToasts()).toHaveLength(1);
    c.advance(100);
    expect(tt.getToasts()).toHaveLength(0);
  });

  it('dismiss and clear remove toasts and cancel timers', () => {
    const c = fakeClock();
    const tt = createToaster({ clock: c });
    const a = tt.toast('a');
    tt.toast('b');
    tt.dismiss(a);
    expect(tt.getToasts().map((x) => x.title)).toEqual(['b']);
    const cleared = vi.fn();
    tt.toast({ title: 'c', onDismiss: cleared });
    tt.clear();
    expect(tt.getToasts()).toEqual([]);
    expect(c.pending()).toBe(0);
    expect(cleared).toHaveBeenCalledWith('clear');
  });

  it('notifies subscribers and keeps array identity while nothing changed', () => {
    const c = fakeClock();
    const tt = createToaster({ clock: c });
    const l = vi.fn();
    const off = tt.subscribe(l);
    tt.toast('a');
    const snap = tt.getToasts();
    tt.pause();
    tt.resume();
    expect(tt.getToasts()).toBe(snap);
    expect(l).toHaveBeenCalledTimes(1);
    off();
    tt.toast('b');
    expect(l).toHaveBeenCalledTimes(1);
  });

  it('setMax grows and shrinks the visible window', () => {
    const tt = createToaster({ clock: fakeClock() });
    for (const n of ['a', 'b', 'c', 'd', 'e']) tt.toast({ title: n, duration: Infinity });
    expect(tt.getToasts()).toHaveLength(3);
    tt.setMax(5);
    expect(tt.getToasts()).toHaveLength(5);
    tt.setMax(1);
    expect(tt.getToasts().map((x) => x.title)).toEqual(['a']);
  });

  it('isolated instances do not share toasts', () => {
    const a = createToaster({ clock: fakeClock() });
    const b = createToaster({ clock: fakeClock() });
    a.toast('only a');
    expect(b.getToasts()).toHaveLength(0);
  });
});

describe('default toast', () => {
  it('is callable with helpers and uses the default queue', () => {
    defaultToaster.clear();
    const id = toast('hello');
    toast.success('ok');
    toast.error('bad');
    toast.info('fyi');
    expect(defaultToaster.getToasts().map((x) => x.tone)).toEqual(['default', 'success', 'error']);
    toast.dismiss(id);
    expect(defaultToaster.getToasts().map((x) => x.tone)).toEqual(['success', 'error', 'info']); // the waiting one moved up
    toast.clear();
    expect(defaultToaster.getToasts()).toHaveLength(0);
  });
});
