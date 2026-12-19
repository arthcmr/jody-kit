import { describe, expect, it } from 'vitest';
import type { Item } from '../types';
import { World, mk } from '../layout/testWorld';
import {
  cascadeAt,
  docKind,
  externalPayload,
  externalToOps,
  filesDropOps,
  filesDropTarget,
  urlHost,
  linksIn,
  takeOutOps,
  toFileEntry,
  type FileEntry,
} from './convert';

let n = 0;
const newId = () => `fil${++n}`;
const makeItem = (type: string, data: Record<string, unknown>): Item =>
  mk(`itm${++n}`, type, 0, 0, type === 'link' ? 300 : 160, type === 'link' ? 330 : 112, { data });

describe('file rows', () => {
  it('knows Google Docs kinds and hosts', () => {
    expect(docKind('https://docs.google.com/spreadsheets/d/1')).toBe('sheet');
    expect(docKind('https://docs.google.com/presentation/d/1')).toBe('slides');
    expect(docKind('https://docs.google.com/document/d/1')).toBe('doc');
    expect(docKind('https://example.org/a.pdf?x=1')).toBe('pdf');
    expect(docKind('https://example.org')).toBe('link');
    expect(urlHost('https://www.example.org/x')).toBe('example.org');
    expect(urlHost('nope')).toBe('');
  });

  it('turns link and media cards into rows; others do not convert', () => {
    const link = mk('l', 'link', 0, 0, 300, 330, {
      data: { url: 'https://www.example.org/p', og: { title: 'OG title' } },
    });
    expect(toFileEntry(link, 'f1', 5)).toEqual({
      id: 'f1',
      src: 'link',
      url: 'https://www.example.org/p',
      title: 'OG title',
      kind: 'link',
      og: { title: 'OG title' },
      at: 5,
    });
    expect(
      toFileEntry({ ...link, data: { url: 'https://example.org', title: 'Mine', titleSet: true } }, 'f', 0)!.title,
    ).toBe('Mine');
    expect(toFileEntry({ ...link, data: { url: 'https://example.org/q' } }, 'f', 0)!.title).toBe('example.org');
    expect(toFileEntry({ ...link, data: {} }, 'f', 0)).toBeNull();
    const media = mk('m', 'media', 0, 0, 320, 200, { data: { fileId: 'blob1', name: 'Plan.pdf', kind: 'pdf' } });
    expect(toFileEntry(media, 'f2', 7)).toEqual({
      id: 'f2',
      src: 'media',
      title: 'Plan.pdf',
      kind: 'pdf',
      media: { fileId: 'blob1', name: 'Plan.pdf', kind: 'pdf', type: 'media', w: 320, h: 200 },
      at: 7,
    });
    expect(toFileEntry({ ...media, data: {} }, 'f', 0)).toBeNull();
    expect(toFileEntry(mk('s', 'sticky', 0, 0, 1, 1), 'f', 0)).toBeNull();
  });

  it('drops cards on the widget: rows first, cards removed', () => {
    const w = new World([
      mk('W', 'widget', 0, 0, 400, 400, { data: { added: [{ id: 'old', src: 'link', title: 'Old', at: 0 }] } }),
      mk('l', 'link', 0, 0, 300, 330, { data: { url: 'https://example.org/a' } }),
      mk('s', 'sticky', 0, 0, 1, 1),
    ]);
    w.apply(filesDropOps(w.get('W'), [w.get('l'), w.get('s')], newId, 1));
    expect((w.get('W').data.added as FileEntry[]).map((e) => e.title)).toEqual(['example.org', 'Old']);
    expect(w.getItem('l')).toBeUndefined();
    expect(w.getItem('s')).toBeDefined();
    expect(filesDropOps(w.get('W'), [w.get('s')], newId, 1)).toEqual([]);
  });

  it('takes rows out as cards, keeping the row with Option', () => {
    const W = mk('W', 'widget', 0, 0, 400, 400, {
      data: { added: [{ id: 'e1', src: 'link', title: 'A', url: 'https://example.org/a', at: 0 }], hidden: [] },
    });
    const e: FileEntry = { id: 'e1', src: 'link', title: 'A', url: 'https://example.org/a', og: { title: 'A' }, at: 0 };
    const ops = takeOutOps(W, e, { x: 500, y: 500 }, makeItem);
    expect(ops[0]).toMatchObject({
      op: 'add',
      item: {
        type: 'link',
        x: 350,
        y: 460,
        w: 300,
        h: 330,
        data: { url: 'https://example.org/a', titleSet: true, card: true },
      },
    });
    expect(ops[1]).toEqual({ op: 'patch', id: 'W', set: {}, data: { added: [] } });
    expect(takeOutOps(W, e, { x: 0, y: 0 }, makeItem, true)).toHaveLength(1);
    const drive = takeOutOps(W, { ...e, src: 'drive', id: 'd1' }, { x: 0, y: 0 }, makeItem);
    expect(drive[1]).toEqual({ op: 'patch', id: 'W', set: {}, data: { hidden: ['d1'] } });
    const m = takeOutOps(
      W,
      { id: 'm1', src: 'media', title: 'x', media: { type: 'media', fileId: 'b', w: 200, h: 100 }, at: 0 },
      { x: 300, y: 300 },
      makeItem,
    );
    expect(m[0]).toMatchObject({ item: { type: 'media', x: 200, y: 270, w: 200, h: 100, data: { fileId: 'b' } } });
    const m2 = takeOutOps(
      W,
      { id: 'm2', src: 'media', title: 'x', media: { type: 'media' }, at: 0 },
      { x: 300, y: 300 },
      makeItem,
    );
    expect(m2[0]).toMatchObject({ item: { x: 140, w: 320 } });
    expect((m[1] as unknown as { data: { added: unknown[] } }).data.added).toHaveLength(1);
  });

  it('filesDropTarget takes only link and media cards', () => {
    const w = new World([
      mk('W', 'widget', 0, 0, 400, 400),
      mk('l', 'link', 0, 0, 1, 1, { data: { url: 'https://example.org' } }),
      mk('m', 'media', 0, 0, 1, 1),
      mk('s', 'sticky', 0, 0, 1, 1),
    ]);
    const t = filesDropTarget(newId, () => 1, { label: 'Add to files' });
    expect(t.accepts([w.get('l'), w.get('m')], w.ctx('W'))).toBe(true);
    expect(t.accepts([w.get('s')], w.ctx('W'))).toBe(false);
    expect(t.over!([w.get('l')], { x: 1, y: 1 }, w.ctx('W'))!.label).toBe('Add to files');
    expect(t.drop([w.get('l')], { x: 1, y: 1 }, w.ctx('W'))).toHaveLength(2);
    expect(filesDropTarget(newId, () => 1).over!([w.get('l')], { x: 1, y: 1 }, w.ctx('W'))!.label).toBeUndefined();
  });
});

describe('external content', () => {
  it('reads links out of pasted text (urls.js)', () => {
    expect(linksIn('example.org  https://example.org/b')).toEqual(['https://example.org/', 'https://example.org/b']);
    expect(linksIn('<https://example.org>')).toEqual(['https://example.org/']);
    expect(linksIn('hello world')).toBeNull();
    expect(linksIn('')).toBeNull();
    expect(linksIn('http://localhost:3000')).toEqual(['http://localhost:3000/']);
    expect(linksIn('https://intranet')).toBeNull();
    expect(linksIn(Array(31).fill('example.org').join(' '))).toBeNull();
    expect(linksIn('https://exa mple.org')).toBeNull();
  });
  it('works out payload kinds', () => {
    expect(externalPayload({ text: 'example.org' })).toEqual({
      kinds: ['url', 'link'],
      urls: ['https://example.org/'],
    });
    expect(externalPayload({ text: 'Buy milk' })).toEqual({ kinds: ['text'], text: 'Buy milk' });
    expect(externalPayload({ files: [1], urls: ['https://example.org'] })).toEqual({
      kinds: ['url', 'link', 'file'],
      urls: ['https://example.org'],
      files: [1],
    });
    expect(externalPayload({})).toEqual({ kinds: [] });
  });
  it('makes new items in a cascade', () => {
    const ops = externalToOps(
      { kinds: ['url', 'text', 'file'], urls: ['https://example.org/a'], text: ' note ', files: ['F'] },
      { x: 1000, y: 1000 },
      makeItem,
    );
    expect(ops).toHaveLength(3);
    expect(ops[0]).toMatchObject({
      op: 'add',
      item: { type: 'link', x: 850, y: 835, data: { url: 'https://example.org/a', title: 'example.org' } },
    });
    expect(ops[1]).toMatchObject({ item: { type: 'sticky', x: 1024 - 80, y: 1024 - 56, data: { text: 'note' } } });
    expect(ops[2]).toMatchObject({ item: { type: 'media', data: { file: 'F' } } });
    expect(externalToOps({ kinds: ['text'], text: 'x' }, { x: 0, y: 0 }, makeItem, { text: 'note' })[0]).toMatchObject({
      item: { type: 'note' },
    });
    expect(cascadeAt({ x: 0, y: 0 }, 2)).toEqual({ x: 48, y: 48 });
  });
});
