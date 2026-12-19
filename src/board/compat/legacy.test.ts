import { describe, expect, it } from 'vitest';
import {
  COMPAT_KEY,
  LEGACY_TYPES,
  fromLegacyBoard,
  fromLegacyItem,
  legacyCellRects,
  toLegacyBoard,
  toLegacyItem,
  type LegacyItem,
} from './legacy';
import { activeTab, mergeTabs, tabsOf, withPatches } from '../core/tabs';
import type { Item } from '../core/types';

// Synthetic records, one per jody-app type, with the fields each type really stores (store/board.js, Board.jsx and
// the item components). Invented content only.
const base = (id: string, type: string, over: Record<string, unknown> = {}): LegacyItem => ({
  id,
  type,
  x: 120,
  y: 80,
  w: 320,
  h: 200,
  by: 'user',
  board: 'plan',
  born: 1700000000000,
  updated: 1700000000500,
  ...over,
});

const FIXTURES: Record<string, LegacyItem[]> = {
  sticky: [
    base('st1', 'sticky', {
      text: 'Draft the outline',
      color: 'butter',
      size: 'main',
      fs: 18,
      font: 'hand',
      bold: false,
      fold: true,
      done: false,
    }),
    base('st2', 'sticky', {
      text: 'Pick a venue',
      color: 'mint',
      size: 'small',
      stepOf: 'st1',
      order: 2,
      done: true,
    }),
    base('st3', 'sticky', { text: 'Loose', color: 'sky', stepOf: null, order: null }),
    base('st4', 'sticky', { text: 'In links', inSet: 'ls1', setAt: 1700000000123 }),
    base('st5', 'sticky', { text: 'Hand placed', cellFree: true, faded: true, doneBy: 'frame' }),
  ],
  text: [base('tx1', 'text', { text: 'Old text box', align: 'left', h: undefined })],
  matrix: [base('mx1', 'matrix', { x: 0, y: 0, w: 1100, h: 760, inboxW: 420, jodyW: 360 })],
  archive: [base('ar1', 'archive', { wSet: true, hSet: 360, title: 'Archive' })],
  stroke: [
    base('sk1', 'stroke', {
      points: [
        [0, 0],
        [10, 12],
        [24, 6],
      ],
      color: 'rgb(var(--ink))',
      width: 3,
    }),
  ],
  sticker: [{ id: 'kk1', type: 'sticker', parent: 'st1', kind: 'star', dx: 96, dy: -13, note: 'Nice', pulse: true }],
  frame: [
    base('fr1', 'frame', {
      x: 1000,
      y: 0,
      w: 1242,
      h: 540,
      tpl: 'kanban',
      title: 'Sprint',
      cols: 3,
      rows: 1,
      colW: [1, 1, 1],
      cells: [{ label: 'To do' }, { label: 'Doing' }, { label: 'Done' }],
    }),
  ],
  linkset: [
    base('ls1', 'linkset', { title: 'Links', view: 'gallery', hSet: 480, collapsed: false }),
    base('ls2', 'linkset', {
      title: 'Docked links',
      view: 'compact',
      pdock: { side: 'right', col: 0, row: 1 },
      dockW: 420,
      dockH: 300,
      viewBeforeDock: 'gallery',
      collapsed: true,
    }),
  ],
  area: [base('ag1', 'area', { title: 'Research', stroke: 'grey', fill: 'none', brain: true, locked: false })],
  edge: [
    {
      id: 'ed1',
      type: 'edge',
      from: 'st1',
      fs: 'e',
      fa: 'w',
      to: 'st4',
      ts: 'w',
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      by: 'user',
      board: 'plan',
      born: 1,
    },
  ],
  section: [base('se1', 'section', { title: 'Block time: write', members: ['st1', 'st4'], task: 'tsk_1' })],
  table: [
    base('tb1', 'table', {
      title: 'Budget',
      columns: [{ key: 'a', label: 'Item' }],
      rows: [{ a: 'Paper' }],
      sized: true,
    }),
  ],
  viz: [
    base('vz1', 'viz', { src: 'tb1', spec: { kind: 'bar', title: 'Budget' }, key: 'k1', picking: false, by: 'jody' }),
  ],
  calendar: [
    base('cl1', 'calendar', { title: 'Calendar', month: '2026-12', w: 840, h: 620, calAway: false }),
    // D-118: the view and the date it is on
    base('cl2', 'calendar', { title: 'Calendar', view: 'week', day: '2026-12-18', month: '2026-12' }),
    base('cl3', 'calendar', { title: 'Calendar', view: 'year', day: '2027-01-05', month: '2027-01' }),
  ],
  doc: [
    base('dc1', 'doc', {
      kind: 'md',
      title: 'Weekly update',
      desc: 'What moved',
      text: '# Notes',
      name: 'weekly.md',
      labFold: true,
    }),
  ],
  media: [
    base('md1', 'media', {
      kind: 'image',
      fileId: 'f_1',
      name: 'photo.png',
      mime: 'image/png',
      size: 2048,
      aw: 800,
      ah: 600,
      archived: true,
      archivedIn: 'ar1',
      archivedAt: 1700000000999,
    }),
    base('md2', 'media', {
      kind: 'audio',
      fileId: 'f_2',
      name: 'memo.m4a',
      mime: 'audio/mp4',
      size: 99,
      archived: false,
      archivedIn: null,
      archivedAt: null,
    }),
  ],
  prompt: [base('pr1', 'prompt', { title: 'Text', text: 'A prompt', glue: { g: 'G1', ax: 'x' } })],
  player: [base('pl1', 'player', { kind: 'spotify', uri: 'spotify:playlist:abc', glue: { g: 'G1', ax: 'x' } })],
  web: [
    base('wb1', 'web', { url: 'https://example.org', title: 'Example', glue: { g: 'G1', ax: 'x', cross: 'bottom' } }),
  ],
  testcard: [base('tc1', 'testcard', { variant: 0, labFold: false, glue: { g: 'G2', ax: 'y' } })],
  widget: [
    base('wg1', 'widget', {
      recipe: { name: 'Today' },
      renderer: 'list',
      settings: { title: 'Today' },
      collapsed: false,
      tabs: ['wg1', 'wg2'],
      tab: 'wg2',
      side: 0.5,
    }),
    base('wg2', 'widget', {
      recipe: { name: 'Mail' },
      renderer: 'inbox',
      settings: {},
      inTab: 'wg1',
      tabs: null,
      tab: null,
      pdock: null,
    }),
    base('wg3', 'widget', {
      recipe: { name: 'Files' },
      renderer: 'files',
      settings: {},
      hidden: ['f_9'],
      pdock: { side: 'left', col: 1, row: 0 },
      dockH: 260,
      labFold: true,
    }),
    base('wg4', 'widget', { recipe: { name: 'Docked' }, renderer: 'list', pdock: { side: 'left' }, collapsed: true }),
  ],
  note: [
    base('nt1', 'note', {
      title: 'Meeting notes',
      text: 'Agreed on scope',
      task: 'tsk_2',
      labFold: true,
      glue: { g: 'G3', ax: 'y' },
    }),
  ],
  result: [
    base('rs1', 'result', {
      kind: 'research',
      section: 'se1',
      sticky: 'st1',
      state: 'ready',
      data: { summary: 'Three options' },
    }),
  ],
  link: [
    base('lk1', 'link', { url: 'https://example.org/a', title: 'Example A', inSet: 'ls1', setAt: 5, editing: false }),
  ],
  image: [base('im1', 'image', { src: 'blob:example', label: 'Sketch', inSet: 'ls1' })],
  voice: [base('vc1', 'voice', { src: 'blob:voice', duration: 12, transcript: 'Call the venue' })],
  slack: [
    base('sl1', 'slack', {
      connected: false,
      hSet: 260,
      pdock: { side: 'right', col: 0, row: 0 },
      dockW: 360,
      collapsed: false,
    }),
  ],
  conn: [base('cn1', 'conn', { source: 'linear', hSet: true, query: 'assignee:me' })],
  pagethumb: [base('pt1', 'pagethumb', { org: 'org_1', pageId: 'gl_org_1', title: 'Global page', remote: true })],
};

// drop undefined values a JSON round trip would drop
const clean = (o: LegacyItem): LegacyItem => JSON.parse(JSON.stringify(o)) as LegacyItem;
const ALL = Object.values(FIXTURES).flat().map(clean);

describe('legacy codec round trip', () => {
  it('has a fixture for every jody-app type', () => {
    expect(Object.keys(FIXTURES).sort()).toEqual([...LEGACY_TYPES].sort());
  });

  for (const [type, list] of Object.entries(FIXTURES))
    it(`${type}: toLegacy(fromLegacy(x)) deep-equals x`, () => {
      for (const raw of list) {
        const x = clean(raw);
        const it = fromLegacyItem(x);
        expect(it.id).toBe(x.id);
        expect(it.type).toBe(x.type);
        expect(JSON.parse(JSON.stringify(it))).toStrictEqual(it); // JSON-safe
        expect(toLegacyItem(it)).toStrictEqual(x);
      }
    });

  it('drops a stored rotation: neither read nor written (C1)', () => {
    for (const rot of [-2, 0, 3, null]) {
      const x = clean(base('r1', 'sticky', { text: 'Turned', rot }));
      const it = fromLegacyItem(x);
      expect('rot' in it).toBe(false);
      expect('rot' in it.data).toBe(false);
      const back = toLegacyItem(it);
      expect('rot' in back).toBe(false);
      const { rot: _drop, ...rest } = x;
      expect(back).toStrictEqual(rest);
    }
  });

  it('a calendar keeps its view and day in data, and a note keeps its date, through the codec (D-118)', () => {
    const cal = fromLegacyItem(clean(base('cl2', 'calendar', { view: 'day', day: '2026-12-18', month: '2026-12' })));
    expect(cal.data).toMatchObject({ view: 'day', day: '2026-12-18', month: '2026-12' });
    expect(
      toLegacyItem({ ...cal, data: { ...cal.data, view: 'year', day: '2027-02-03', month: '2027-02' } }),
    ).toMatchObject({
      view: 'year',
      day: '2027-02-03',
      month: '2027-02',
    });
    const note = clean(
      base('cn1', 'sticky', { text: 'On a day', cal: { id: 'cl2', date: '2026-12-18', dx: 8, dy: 30 }, calAway: true }),
    );
    expect(toLegacyItem(fromLegacyItem(note))).toStrictEqual(note);
  });

  it('a whole board round trips too', () => {
    expect(toLegacyBoard(fromLegacyBoard(ALL))).toStrictEqual(ALL);
  });
});

describe('legacy codec mapping', () => {
  const get = (id: string) => fromLegacyItem(ALL.find((x) => x.id === id)!);

  it('relations become kit fields', () => {
    expect(get('st2').parent).toEqual({ id: 'st1', order: 2 });
    expect(get('st2').data.stepOf).toBeUndefined();
    expect(get('st3').parent).toBeUndefined();
    expect(get('st3').data).toMatchObject({ stepOf: null, order: null });
    expect(get('st4').parent).toEqual({ id: 'ls1', order: 1700000000123 });
    expect(get('lk1').parent).toEqual({ id: 'ls1', order: 5 });
    expect(get('md1').parent).toEqual({ id: 'ar1', order: 1700000000999 });
    expect(get('kk1').parent).toEqual({ id: 'st1' });
    expect(get('kk1').data).toEqual({
      kind: 'star',
      dx: 96,
      dy: -13,
      note: 'Nice',
      pulse: true,
      [COMPAT_KEY]: { absent: ['x', 'y', 'w', 'h'] },
    });
    expect(get('ls2').dock).toEqual({ side: 'right', col: 0, row: 1, w: 420, h: 300, prevView: 'gallery' });
    expect(get('ls2').fold).toBe(true); // collapsed when there is no labFold
    expect(get('wg1').fold).toBe(false);
    expect(get('wg3').fold).toBe(true); // a widget with labFold only
    expect(get('dc1').fold).toBe(true);
    expect(get('wg2').tab).toEqual({ host: 'wg1', index: 0 });
    expect(get('wg1').tab).toEqual({ host: 'wg1', index: 0, active: false });
    expect(get('ar1').sized).toEqual({ w: true, h: true });
    expect(get('cn1').sized).toEqual({ h: true });
    expect(get('wb1').glue).toEqual({ g: 'G1', ax: 'row', cross: true });
    expect(get('tc1').glue).toEqual({ g: 'G2', ax: 'col' });
    expect(get('st1').by).toBe('you');
    expect(get('vz1').by).toBe('jody');
    expect(get('rs1').data.data).toEqual({ summary: 'Three options' });
    expect(get('wg4').dock).toEqual({ side: 'left', col: 0, row: 0, w: 320 });
  });

  it('a board resolves tab indices and template frame cells', () => {
    const items = fromLegacyBoard(ALL);
    const by = Object.fromEntries(items.map((i) => [i.id, i]));
    expect(by.wg2!.tab).toEqual({ host: 'wg1', index: 1, active: true });
    expect(tabsOf(by, 'wg1')).toEqual(['wg1', 'wg2']);
    expect(activeTab(by, 'wg1')).toBe('wg2');
    // a card in a frame cell
    const f = ALL.find((x) => x.id === 'fr1')!;
    const cells = legacyCellRects(f);
    expect(cells).toHaveLength(3);
    const card: LegacyItem = {
      id: 'cc',
      type: 'note',
      x: cells[1]!.x + 10,
      y: cells[1]!.y + 10,
      w: 100,
      h: 60,
      board: 'plan',
      cellFree: true,
    };
    const [conv] = fromLegacyBoard([f, card]).slice(1);
    expect(conv!.parent).toEqual({ id: 'fr1', slot: 1, free: true });
    expect(conv!.data.cellFree).toBeUndefined();
    expect(toLegacyBoard(fromLegacyBoard([f, card]))[1]).toStrictEqual(card);
    const plain: LegacyItem = { ...card, cellFree: undefined };
    delete plain.cellFree;
    expect(fromLegacyBoard([f, plain])[1]!.parent).toEqual({ id: 'fr1', slot: 1 });
    expect(toLegacyBoard(fromLegacyBoard([f, plain]))[1]).toStrictEqual(plain);
    // another page, a widget, or cells off: no parent
    expect(fromLegacyBoard([f, { ...card, page: 'p2' }])[1]!.parent).toBeUndefined();
    expect(fromLegacyBoard([f, { ...card, type: 'widget' }])[1]!.parent).toBeUndefined();
    expect(fromLegacyBoard([f, card], { cells: false })[1]!.parent).toBeUndefined();
    const outside = { ...card, x: -5000 };
    expect(fromLegacyBoard([f, outside])[1]!.parent).toBeUndefined();
    expect(legacyCellRects({ id: 'z', type: 'frame' })).toHaveLength(1);
  });

  it('kit edits write back the legacy way', () => {
    const items = fromLegacyBoard(ALL);
    const by = Object.fromEntries(items.map((i) => [i.id, i])) as Record<string, Item>;
    // merge a third widget into wg1's tabs with the kit's tabs module
    const merged = withPatches(by, mergeTabs(by, 'wg1', 'wg3'));
    const legacy = toLegacyBoard(Object.values(merged));
    const L = Object.fromEntries(legacy.map((x) => [x.id, x]));
    expect(L.wg1!.tabs).toEqual(['wg1', 'wg2', 'wg3']);
    expect(L.wg1!.tab).toBe('wg3');
    expect(L.wg3!.inTab).toBe('wg1');
    expect(L.wg3!.pdock).toBeUndefined();
    // sized and dock changes
    const slack = { ...by.sl1!, sized: { h: false }, dock: { ...by.sl1!.dock!, w: 400 } };
    expect(toLegacyItem(slack).hSet).toBeUndefined();
    expect(toLegacyItem(slack).dockW).toBe(400);
    const conn = { ...by.cn1!, sized: { h: true, w: true } };
    expect(toLegacyItem(conn)).toMatchObject({ hSet: true, wSet: true });
    const ar = { ...by.ar1!, sized: { w: true, h: false } };
    expect(toLegacyItem(ar).hSet).toBeUndefined();
    const ls = { ...by.ls1!, sized: { h: true } };
    expect(toLegacyItem(ls).hSet).toBe(480);
    const lsOff = { ...by.ls1!, sized: { h: false } };
    expect('hSet' in toLegacyItem(lsOff)).toBe(false);
    const lsOn = { ...fromLegacyItem(clean(base('z', 'linkset', { hSet: 0 }))), sized: { h: true } };
    expect(toLegacyItem(lsOn).hSet).toBe(200);
    // a widget docked with no dockW: the width is written once it changes
    const wg4 = by.wg4!;
    expect(toLegacyItem({ ...wg4, dock: { ...wg4.dock!, w: 500, col: 2 } }).pdock).toEqual({ side: 'left', col: 2 });
    expect(toLegacyItem({ ...wg4, dock: { ...wg4.dock!, w: 500 } }).dockW).toBe(500);
    // kit-made relations on a fresh item
    const fresh: Item = {
      id: 'n',
      type: 'note',
      x: 1,
      y: 2,
      w: 3,
      h: 4,
      data: {},
      parent: { id: 'ls1' },
      glue: { g: 'G', ax: 'col', cross: true },
      fold: true,
      by: 'you',
    };
    expect(toLegacyItem(fresh)).toStrictEqual({
      id: 'n',
      type: 'note',
      x: 1,
      y: 2,
      w: 3,
      h: 4,
      inSet: 'ls1',
      glue: { g: 'G', ax: 'y', cross: true },
      labFold: true,
      by: 'user',
    });
    const archived: Item = { ...fresh, parent: { id: 'ar1', order: 3 }, glue: undefined, data: { archived: true } };
    expect(toLegacyItem(archived)).toMatchObject({ archivedIn: 'ar1', archivedAt: 3 });
    const sticker: Item = { id: 'k', type: 'sticker', x: 0, y: 0, w: 0, h: 0, data: {}, parent: { id: 'p' } };
    expect(toLegacyItem(sticker).parent).toBe('p');
    const host: Item = { id: 'h', type: 'widget', x: 0, y: 0, w: 1, h: 1, data: {}, tab: { host: 'h', index: 0 } };
    expect(toLegacyItem(host)).toStrictEqual({ id: 'h', type: 'widget', x: 0, y: 0, w: 1, h: 1 });
    expect(toLegacyBoard([host])[0]!.tabs).toEqual(['h']);
  });

  it('odd legacy values survive', () => {
    const odd = [
      clean(
        base('o1', 'note', {
          x: null,
          locked: 'yes',
          born: 'never',
          by: 'you',
          glue: { g: 'G', ax: 'x', extra: 1 },
        }),
      ),
      clean(base('o2', 'note', { glue: { g: 'G' }, pdock: { side: 'top' } })),
      clean(base('o3', 'note', { glue: { g: 'G', ax: 'row', cross: false }, pdock: { side: 'left', col: 'a' } })),
      clean(
        base('o4', 'widget', {
          pdock: { side: 'left', col: 0, row: 0, extra: true },
          dockW: null,
          inTab: 'o4',
          tabs: ['o4'],
        }),
      ),
      clean(
        base('o5', 'widget', { pdock: { side: 'right', col: 0, row: 0 }, dockW: null, tabs: ['a', 'o5'], tab: null }),
      ),
      clean(base('o6', 'sticky', { stepOf: 'st1', order: 'first', parent: 'nope' })),
      { id: 'o7', type: 'widget', hSet: null, collapsed: 'no' },
    ];
    for (const x of odd) expect(toLegacyItem(fromLegacyItem(x))).toStrictEqual(x);
    expect(fromLegacyItem(odd[1]!).glue).toEqual({ g: 'G', ax: 'row' });
    expect(fromLegacyItem(odd[4]!).tab).toEqual({ host: 'o5', index: 1, active: true });
    expect(fromLegacyItem(odd[4]!).dock!.w).toBe(320);
  });
});
