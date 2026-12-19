import { describe, expect, it } from 'vitest';
import { mediaItems } from './widgets';
import { sampleMedia, sampleRng } from './samples';

describe('samples', () => {
  it('is deterministic per seed and differs across seeds', () => {
    expect(sampleMedia('a')).toEqual(sampleMedia('a'));
    expect(sampleRng(1).next()).toBe(sampleRng(1).next());
    const kinds = new Set(Array.from({ length: 30 }, (_, i) => sampleMedia(i).data.kind));
    expect(kinds.size).toBeGreaterThan(2);
  });
  it('gives every item def a sample of its own type, with no remote address', () => {
    expect(mediaItems.map((d) => d.type)).toEqual(['media', 'player', 'prompt', 'web', 'doc', 'edge']);
    for (const d of mediaItems) {
      const it = d.sample('seed-1');
      expect(it.type).toBe(d.type);
      expect(it.id).toMatch(new RegExp(`^${d.type}-`));
      const json = JSON.stringify(it);
      expect(json).not.toMatch(/https?:\/\/(?!\w+\.example\.org|example\.org)/);
    }
  });
  it('builds a media sample of each kind with a matching card size', () => {
    for (const k of ['image', 'video', 'audio', 'pdf', 'model', 'file', 'recording'] as const) {
      const it = sampleMedia(3, k);
      expect(it.data.kind).toBe(k);
      expect(it.w).toBeGreaterThan(0);
    }
  });
});
