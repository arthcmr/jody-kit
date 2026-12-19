import { describe, expect, it } from 'vitest';
import { cardSize, fileTint, fileTintKey, fmtDur, fmtSize, kindOf, mediaMeta, mediaStatus } from './kinds';

describe('kindOf', () => {
  it('classifies by MIME type', () => {
    expect(kindOf({ name: 'a', type: 'image/png' })).toBe('image');
    expect(kindOf({ name: 'a', type: 'video/mp4' })).toBe('video');
    expect(kindOf({ name: 'a', type: 'audio/mpeg' })).toBe('audio');
    expect(kindOf({ name: 'a', type: 'application/pdf' })).toBe('pdf');
    expect(kindOf({ name: 'a', type: 'model/gltf-binary' })).toBe('model');
  });
  it('falls back to the extension', () => {
    expect(kindOf({ name: 'Report.PDF' })).toBe('pdf');
    for (const n of ['a.glb', 'a.gltf', 'a.obj', 'a.stl', 'a.fbx', 'a.usdz', 'a.ply'])
      expect(kindOf({ name: n })).toBe('model');
    expect(kindOf({ name: 'notes.txt', type: 'text/plain' })).toBe('file');
    expect(kindOf({})).toBe('file');
  });
  it('lets a model extension win over a generic MIME type', () => {
    expect(kindOf({ name: 'part.stl', type: 'application/octet-stream' })).toBe('model');
  });
});

describe('formatting', () => {
  it('formats sizes', () => {
    expect(fmtSize(812)).toBe('812 B');
    expect(fmtSize(46_000)).toBe('46 KB');
    expect(fmtSize(3_200_000)).toBe('3.2 MB');
    expect(fmtSize(1_100_000_000)).toBe('1.1 GB');
  });
  it('formats durations', () => {
    expect(fmtDur(0)).toBe('0:00');
    expect(fmtDur(65.9)).toBe('1:05');
    expect(fmtDur(600)).toBe('10:00');
  });
  it('builds the meta line', () => {
    expect(mediaMeta({ kind: 'recording', dur: 75, size: 2_500_000, marks: 3 })).toBe(
      'Recording · 1:15 · 2.5 MB · 3 marks',
    );
    expect(mediaMeta({ kind: 'model' })).toBe('3D model');
  });
});

describe('cardSize', () => {
  it('sizes images by aspect, clamped', () => {
    expect(cardSize('image', { aw: 1600, ah: 900 })).toEqual({ w: 380, h: Math.round((364 * 900) / 1600) + 16 + 52 });
    expect(cardSize('image', { aw: 100, ah: 1000 }).h).toBe(560 + 16 + 52);
    expect(cardSize('image', { aw: 1000, ah: 100 }).h).toBe(160 + 16 + 52);
    expect(cardSize('video').h).toBe(Math.round(364 * (9 / 16)) + 68);
  });
  it('has fixed sizes for the other kinds', () => {
    expect(cardSize('audio')).toEqual({ w: 380, h: 150 });
    expect(cardSize('pdf')).toEqual({ w: 380, h: 500 });
    expect(cardSize('model')).toEqual({ w: 380, h: 380 });
    expect(cardSize('file')).toEqual({ w: 320, h: 120 });
  });
});

describe('mediaStatus', () => {
  it('reads url null as missing and undefined as loading, except for plain files', () => {
    expect(mediaStatus({ kind: 'image', url: null })).toBe('missing');
    expect(mediaStatus({ kind: 'image' })).toBe('loading');
    expect(mediaStatus({ kind: 'file' })).toBe('ready');
    expect(mediaStatus({ kind: 'image', url: 'x' })).toBe('ready');
  });
  it('lets an explicit status win', () => {
    expect(mediaStatus({ kind: 'image', url: 'x', status: 'error' })).toBe('error');
  });
});

describe('file tints', () => {
  it('maps names and types to palette keys', () => {
    expect(fileTintKey({ name: 'brief.docx' })).toBe('doc');
    expect(fileTintKey({ name: 'plan.xlsx' })).toBe('sheet');
    expect(fileTintKey({ name: 'talk.pptx' })).toBe('deck');
    expect(fileTintKey({ name: 'a.pdf' })).toBe('pdf');
    expect(fileTintKey({ name: 'a.glb' })).toBe('model');
    expect(fileTintKey({ name: 'x', mime: 'image/png' })).toBe('image');
    expect(fileTintKey({ name: 'archive.zip' })).toBeNull();
  });
  it('returns the palette hex', () => {
    expect(fileTint({ name: 'a.docx' })).toBe('#2F6FED');
    expect(fileTint({ name: 'a.zip' })).toBeNull();
  });
});
