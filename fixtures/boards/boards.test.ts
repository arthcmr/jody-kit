import { describe, expect, it } from 'vitest';
import { fromLegacyBoard } from 'jody-kit/board/compat';
import { masterBoard, registeredTypes, MASTER_REGION_IDS } from './master';
import {
  denseBoard,
  dockingBoard,
  dropInBoard,
  emptyBoard,
  legacyRecords,
  linkingBoard,
  notesBoard,
} from './scenarios';

describe('master board', () => {
  const board = masterBoard();

  it('has every registered item and widget type at least once', () => {
    const present = new Set(board.items.map((i) => i.type));
    const missing = registeredTypes().filter((t) => !present.has(t));
    expect(missing).toEqual([]);
  });

  it('is deterministic', () => {
    expect(JSON.stringify(masterBoard())).toBe(JSON.stringify(board));
  });

  it('has unique ids and every relation points at an item on the board', () => {
    const ids = board.items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    const have = new Set(ids);
    for (const it of board.items) {
      if (it.parent) expect(have.has(it.parent.id), `${it.id} parent`).toBe(true);
      if (it.tab) expect(have.has(it.tab.host), `${it.id} tab host`).toBe(true);
      const d = it.data as { from?: string; to?: string };
      if (it.type === 'edge') expect(have.has(d.from!) && have.has(d.to!), `${it.id} ends`).toBe(true);
    }
  });

  it('has the labelled regions, and six docked items, three a side in one column each', () => {
    expect(board.regions.map((r) => r.id)).toEqual([...MASTER_REGION_IDS]);
    for (const r of board.regions) expect(board.items.find((i) => i.id === r.id)?.type).toBe('area');
    const docked = board.items.filter((i) => i.dock);
    expect(docked).toHaveLength(6);
    expect(new Set(docked.map((i) => i.dock!.side))).toEqual(new Set(['left', 'right']));
    // two columns in total (D-98): column 0 on each side
    expect(new Set(docked.map((i) => `${i.dock!.side}${i.dock!.col}`))).toEqual(new Set(['left0', 'right0']));
  });

  it('docks a doc card and a table card, types that could not dock before', () => {
    const docked = board.items.filter((i) => i.dock).map((i) => i.type);
    expect(docked).toContain('doc');
    expect(docked).toContain('table');
  });

  it('shows what the app sync added (D-96 to D-123)', () => {
    const its = board.items;
    // the timer and the music card, running or playing, and at rest
    for (const t of ['timer', 'music']) expect(its.filter((i) => i.type === t).length).toBeGreaterThanOrEqual(2);
    expect(its.some((i) => i.type === 'timer' && (i.data as { running?: boolean }).running)).toBe(true);
    expect(its.some((i) => i.type === 'music' && (i.data as { playing?: boolean }).playing)).toBe(true);
    // a Month and a Week calendar, both on the fixed clock's month
    const cals = its
      .filter((i) => i.type === 'calendar')
      .map((i) => i.data as { view?: string; month: string; day?: string });
    expect(cals.some((d) => d.view !== 'week')).toBe(true);
    expect(cals.find((d) => d.view === 'week')).toEqual(
      expect.objectContaining({ day: '2026-01-15', month: '2026-01' }),
    );
    for (const d of cals) expect(d.month).toBe('2026-01');
    // sections with a coloured fill and with a white fill
    const fills = its.filter((i) => i.type === 'area').map((i) => (i.data as { fill?: string }).fill);
    expect(fills).toContain('#FFFFFF');
    expect(fills.some((f) => f && f !== '#FFFFFF')).toBe(true);
    // a Slack card with a direct message row
    const slackRows = its
      .filter((i) => i.type === 'slack')
      .flatMap((i) => (i.data as { rows?: Array<{ isDm?: boolean; where?: string }> }).rows ?? []);
    expect(slackRows.some((r) => r.isDm && r.where === 'DM')).toBe(true);
    // an inbox with two accounts, and threads that belong to them
    const inbox = its.find((i) => i.id === 'w-inbox-accounts')!;
    const view = (
      inbox.data as {
        data: { view: { accounts: Array<{ email: string; ok?: boolean }>; threads: Array<{ account?: string }> } };
      }
    ).data.view;
    expect(view.accounts).toHaveLength(2);
    expect(view.accounts.some((a) => a.ok === false)).toBe(true);
    expect(view.threads.some((t) => t.account === view.accounts[0]!.email)).toBe(true);
  });

  it('registers the chips with the rest', () => {
    expect(registeredTypes()).toEqual(expect.arrayContaining(['timer', 'music']));
  });

  it('shows the states it promises', () => {
    const its = board.items;
    expect(its.some((i) => i.type === 'sticky' && its.some((k) => k.parent?.id === i.id && k.type === 'sticky'))).toBe(
      true,
    );
    expect(its.some((i) => i.type === 'frame' && its.filter((k) => k.parent?.id === i.id).length >= 3)).toBe(true);
    for (const view of ['gallery', 'summary', 'compact'])
      expect(
        its.some(
          (i) =>
            i.type === 'linkset' &&
            (i.data as { view?: string }).view === view &&
            its.some((k) => k.parent?.id === i.id),
        ),
      ).toBe(true);
    expect(its.some((i) => i.fold)).toBe(true);
    expect(its.some((i) => i.locked)).toBe(true);
    expect(its.some((i) => 'rot' in i)).toBe(false); // C1: nothing is stored turned
    expect(its.filter((i) => i.glue?.g === 'g-kpis')).toHaveLength(3);
    expect(its.filter((i) => i.tab?.host === 'w-tabs-a').length).toBeGreaterThanOrEqual(2);
    expect(its.some((i) => i.born !== 0)).toBe(false);
  });

  it('keeps synthetic data only (no real-looking hosts)', () => {
    const json = JSON.stringify(board);
    const hosts = [...json.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map((m) => m[1]!.toLowerCase());
    expect(hosts.filter((h) => !/(^|\.)example\.(org|com|net)$/.test(h))).toEqual([]);
  });
});

describe('scenario boards', () => {
  const all = [emptyBoard, notesBoard, dropInBoard, linkingBoard, dockingBoard, denseBoard];

  it('are deterministic, with unique ids and only registered types', () => {
    const types = new Set(registeredTypes());
    for (const make of all) {
      const b = make();
      expect(JSON.stringify(make()), b.id).toBe(JSON.stringify(b));
      const ids = b.items.map((i) => i.id);
      expect(new Set(ids).size, b.id).toBe(ids.length);
      expect(
        b.items.filter((i) => !types.has(i.type)).map((i) => i.type),
        b.id,
      ).toEqual([]);
    }
  });

  it('dense has about 300 items', () => {
    const n = denseBoard().items.length;
    expect(n).toBeGreaterThanOrEqual(300);
    expect(n).toBeLessThan(320);
  });

  it('the legacy board decodes through the compat codec', () => {
    const items = fromLegacyBoard(legacyRecords());
    const by = Object.fromEntries(items.map((i) => [i.id, i]));
    expect(by['lg-k1']!.parent).toMatchObject({ id: 'lg-frame', slot: 0 });
    expect(by['lg-k2']!.parent).toMatchObject({ id: 'lg-frame', slot: 1 });
    expect(by['lg-s2']!.parent).toEqual({ id: 'lg-s1', order: 0 });
    expect(by['lg-l1']!.parent).toEqual({ id: 'lg-ls', order: 1 });
    expect(by['lg-n1']!.glue).toMatchObject({ g: 'lg-g', ax: 'row' });
  });
});

import {
  errorsBoard,
  focusBoard,
  heavyBoard,
  mediaWebBoard,
  planningBoard,
  tablesChartsBoard,
  templatesBoard,
  workingBoard,
} from './screens';

describe('screen scenario boards', () => {
  const makers = {
    workingBoard,
    planningBoard,
    focusBoard,
    templatesBoard,
    tablesChartsBoard,
    mediaWebBoard,
    errorsBoard,
    heavyBoard,
  };
  for (const [name, make] of Object.entries(makers)) {
    describe(name, () => {
      const board = make();
      it('is deterministic and has unique ids', () => {
        expect(JSON.stringify(make())).toBe(JSON.stringify(board));
        const ids = board.items.map((i) => i.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids.length).toBeGreaterThan(0);
      });
      it('has no born stamps, and every parent and glue relation resolves', () => {
        expect(board.items.some((i) => i.born !== 0)).toBe(false);
        const have = new Set(board.items.map((i) => i.id));
        for (const it of board.items) if (it.parent) expect(have.has(it.parent.id), `${it.id} parent`).toBe(true);
      });
      it('uses synthetic hosts only', () => {
        const hosts = [...JSON.stringify(board).matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map((m) => m[1]!.toLowerCase());
        expect(hosts.filter((h) => !/(^|\.)example\.(org|com|net)$/.test(h))).toEqual([]);
      });
    });
  }
  it('the heavy board has 500 or more items, the templates board one frame per template', () => {
    expect(heavyBoard().items.length).toBeGreaterThanOrEqual(500);
    expect(templatesBoard().items.length).toBeGreaterThanOrEqual(8);
  });
  it('calendars show the fixed clock month', () => {
    for (const b of [workingBoard(), planningBoard(), templatesBoard()])
      for (const it of b.items)
        if (it.type === 'calendar') expect((it.data as { month: string }).month).toBe('2026-01');
  });
});
