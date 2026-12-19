import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi } from '../../board/react/mockApi';
import { TEMPLATES } from '../../board/core/layout/templates';
import { cellRects, frameModelOf } from '../../board/core/layout/cells';
import {
  archiveWidget,
  calendarWidget,
  containerItems,
  containerWidgets,
  matrixWidget,
  sectionWidget,
  templateItem,
} from './widgets';
import { Section, sectionGripColor } from './Section';
import { ContainerViewProvider } from './context';
import { Calendar } from './Calendar';
import { ArchiveZone } from './ArchiveZone';
import { Matrix } from './Matrix';
import { SectionBar, sectionBarPlace } from './SectionBar';

describe('container declarations', () => {
  it('declares every type with drop targets under both profiles', () => {
    expect(containerWidgets.map((d) => d.type)).toEqual([
      'frame',
      'linkset',
      'area',
      'section',
      'calendar',
      'matrix',
      'archive',
    ]);
    expect(containerItems).toBe(containerWidgets);
    for (const d of containerItems) {
      const it = d.sample(1)[0]!;
      const caps = typeof d.caps === 'function' ? d.caps(it) : d.caps;
      expect(caps.zone).toBe(true);
      expect(caps.drop).toBeTruthy();
      const parity = typeof d.parityCaps === 'function' ? d.parityCaps(it) : d.parityCaps;
      if (d.type !== 'section') expect(parity?.drop).toBeTruthy();
    }
  });

  it('sections size from every edge but the top and use the section corner set; Links, calendars, templates are solid', () => {
    const capsOf = (type: string) => {
      const d = containerItems.find((w) => w.type === type)!;
      const it = d.sample(1)[0]!;
      return typeof d.caps === 'function' ? d.caps(it) : d.caps;
    };
    for (const t of ['area', 'section']) {
      const c = capsOf(t);
      expect(c.resize && c.resize.noEdges, t).toEqual(['n']);
      expect(c.handles, t).toEqual({ set: 'section' });
      expect(c.solid, t).toBeFalsy();
      expect(c.dock, t).toBeFalsy();
    }
    for (const t of ['frame', 'linkset', 'calendar']) expect(capsOf(t).solid, t).toBe(true);
    for (const t of ['matrix', 'archive']) expect(capsOf(t).solid, t).toBeFalsy();
    expect(capsOf('linkset').dock).toEqual({ width: 420, view: 'compact' });
    for (const t of ['frame', 'calendar', 'matrix', 'archive']) expect(capsOf(t).dock, t).toBeFalsy();
  });
  it('makes an item for every template at its effective size', () => {
    for (const t of TEMPLATES) {
      const it = templateItem(t.id, { x: 10, y: 20 })!;
      expect(it.x).toBe(10);
      if (t.kind === 'frame') expect([it.w, it.h]).toEqual([t.w, t.h]);
    }
    expect(templateItem('kanban')!.w).toBe(1242);
    expect(templateItem('nope')).toBeNull();
  });
  it('samples are seeded and children sit in their cells', () => {
    const a = containerItems[0]!.sample(7);
    expect(containerItems[0]!.sample(7)).toEqual(a);
    const [f, ...cards] = a;
    const rects = cellRects(f!, frameModelOf(f!));
    for (const c of cards) {
      const r = rects[c.parent!.slot as number]!;
      expect(c.x).toBeGreaterThanOrEqual(r.x);
      expect(c.y).toBeGreaterThanOrEqual(r.y);
    }
  });
});

describe('Section', () => {
  it('draws the chips and renames on double-click', async () => {
    const [s] = sectionWidget.sample(1);
    const area = { ...s!, type: 'area', data: { title: 'Section 1', stroke: 'blue' } };
    let title = '';
    render(
      <Section
        item={area as never}
        api={mockApi(area, { onChange: (n) => (title = String(n.data.title)) }) as never}
      />,
    );
    await userEvent.dblClick(screen.getByText('Section 1'));
    await userEvent.type(screen.getByRole('textbox', { name: 'Section name' }), '{Control>}a{/Control}Research{Enter}');
    expect(title).toBe('Research');
  });
  it('fills with the theme panel colour unless a fill is chosen', () => {
    const [s] = sectionWidget.sample(1);
    const area = { ...s!, type: 'area', data: { title: 'Plain', stroke: 'blue' } };
    const { container, rerender } = render(<Section item={area as never} api={mockApi(area) as never} />);
    const box = () => container.querySelector('[data-jk-part="box"]') as HTMLElement;
    expect(box().style.background).toBe('var(--panel)');
    const filled = { ...area, data: { ...area.data, fill: '#FCEDC2' } };
    rerender(<Section item={filled as never} api={mockApi(filled) as never} />);
    expect(box().style.background).toBe('rgb(252, 237, 194)');
  });
  const area = () => {
    const [s] = sectionWidget.sample(1);
    return { ...s!, type: 'area', w: 600, h: 400, data: { title: 'Plain', stroke: 'blue' } };
  };
  it('D-96, D-99: the name chips sit centred above the section at every zoom, never inside', () => {
    const a = area();
    for (const zoom of [0.1, 1]) {
      const { container, unmount } = render(<Section item={a as never} api={mockApi(a) as never} zoom={zoom} />);
      const chips = container.querySelector('[data-jk-part="chips"]') as HTMLElement;
      expect(chips.style.transform).toBe('translate(-50%, calc(-100% - 6px))');
      expect(chips.parentElement).toHaveClass('left-1/2');
      expect(container.querySelector('[data-inside]')).toBeNull();
      unmount();
    }
  });
  it('D-121: the grip strip and grip come from the look; 0 is a valid value for each one', () => {
    const a = area();
    const look = {
      gripStrip: 0,
      gripX: 0,
      gripY: 0,
      gripStroke: 0,
      gripGap: 0,
      gripLen: 0,
      gripLines: 0,
      gripFollow: 0,
    };
    const { container } = render(
      <ContainerViewProvider value={{ look }}>
        <Section item={a as never} api={mockApi(a) as never} />
      </ContainerViewProvider>,
    );
    const strip = container.querySelector('[data-grip-strip]') as HTMLElement;
    expect(strip.style.height).toBe('calc(0px * var(--grip-k))');
    const grip = container.querySelector('[data-jk-part="grip"]') as HTMLElement;
    expect(grip.style.left).toBe('calc(0px * var(--grip-k))');
    expect(grip.style.top).toBe('calc(0px * var(--grip-k))');
    expect(
      (container.querySelector('[data-jk="section"]') as HTMLElement).style.getPropertyValue('--grip-follow'),
    ).toBe('0');
    expect(grip.querySelectorAll('path')).toHaveLength(0);
  });
  it('the grip defaults are the D-121 set: 40 px strip, 2 lines 26 long, 20 from the left and 16 from the top', () => {
    const a = area();
    const { container } = render(<Section item={a as never} api={mockApi(a) as never} />);
    expect((container.querySelector('[data-grip-strip]') as HTMLElement).style.height).toBe(
      'calc(40px * var(--grip-k))',
    );
    const grip = container.querySelector('[data-jk-part="grip"]') as HTMLElement;
    expect(grip.style.left).toBe('calc(20px * var(--grip-k))');
    expect(grip.style.top).toBe('calc(16px * var(--grip-k))');
    expect(grip.querySelectorAll('path')).toHaveLength(2);
    expect(grip.querySelector('svg')).toHaveAttribute('width', '26');
    expect(grip.style.color).toBe('var(--grip)');
  });
  it('the grip shows only from gripMinZ percent zoom, and not on a locked section', () => {
    const a = area();
    const camera = (z: number) => ({ get: () => ({ z }), subscribe: () => () => {} });
    const view = (z: number) => (
      <ContainerViewProvider value={{ camera: camera(z) }}>
        <Section item={a as never} api={mockApi(a) as never} />
      </ContainerViewProvider>
    );
    const { container, rerender } = render(view(0.58));
    expect(container.querySelector('[data-grip-strip]')).toBeNull();
    rerender(view(0.59));
    expect(container.querySelector('[data-grip-strip]')).not.toBeNull();
    const locked = { ...a, locked: true };
    rerender(
      <ContainerViewProvider value={{ camera: camera(1) }}>
        <Section item={locked as never} api={mockApi(locked) as never} />
      </ContainerViewProvider>,
    );
    expect(container.querySelector('[data-grip-strip]')).toBeNull();
  });
  it('grip colour: the token on white, the same hue darker on a fill, lighter on a dark fill', () => {
    expect(sectionGripColor(undefined, 35)).toBe('var(--grip)');
    expect(sectionGripColor('#FFFFFF', 35)).toBe('var(--grip)');
    expect(sectionGripColor('#FCEDC2', 35)).toBe('oklch(from #FCEDC2 calc(l - 0.35) calc(c * 2.4) h)');
    expect(sectionGripColor('#1E1E1E', 35)).toBe('oklch(from #1E1E1E calc(l + 0.35) c h)');
    expect(sectionGripColor('#FCEDC2', 0)).toBe('oklch(from #FCEDC2 calc(l - 0) calc(c * 2.4) h)');
  });
  it('D-96: held over it, the section shows the connect look and no stroke; selected, no stroke either', () => {
    const a = area();
    const pv = { tone: 'accept' as const };
    const { container, rerender } = render(<Section item={a as never} api={mockApi(a) as never} drop={pv} />);
    expect(container.querySelector('.jk-section-over')).not.toBeNull();
    const box = () => container.querySelector('[data-jk-part="box"]') as HTMLElement;
    expect(box().style.boxShadow).toContain('0px / var(--cam-z, 1)');
    expect(box().style.background).toBe('var(--panel)');
    rerender(<Section item={a as never} api={mockApi(a, { selected: true }) as never} />);
    expect(container.querySelector('.jk-section-over')).toBeNull();
    expect(box().style.boxShadow).toContain('0px / var(--cam-z, 1)');
    rerender(<Section item={a as never} api={mockApi(a) as never} />);
    expect(box().style.boxShadow).toContain('1.5px / var(--cam-z, 1)');
  });
  it('task variant shows the stage and autonomy', () => {
    const [s, ...kids] = sectionWidget.sample(1);
    render(<Section item={s as never} api={mockApi(s!, { children: kids }) as never} />);
    expect(screen.getByText('· Jody is working')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ask first' })).toBeInTheDocument();
  });
  it('D-99: the bar sits above the section, pinned under the top bar when its top is off screen', () => {
    expect(sectionBarPlace({ x: 600, y: 400 }, 1400)).toEqual({ left: 600, top: 304 });
    expect(sectionBarPlace({ x: 600, y: 120 }, 1400).top).toBe(72);
    expect(sectionBarPlace({ x: 600, y: -300 }, 1400).top).toBe(72);
    expect(sectionBarPlace({ x: 10, y: 400 }, 1400).left).toBe(240);
    expect(sectionBarPlace({ x: 1390, y: 400 }, 1400).left).toBe(1160);
    render(<SectionBar value={{}} onChange={() => {}} anchor={{ x: 600, y: -50 }} />);
    expect(screen.getByRole('toolbar')).toHaveStyle({ top: '72px' });
  });
  it('SectionBar toggles Brain and Lock', async () => {
    const patches: unknown[] = [];
    render(<SectionBar value={{ stroke: 'grey' }} onChange={(p) => patches.push(p)} onRename={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Brain' }));
    await userEvent.click(screen.getByRole('button', { name: 'Lock' }));
    expect(patches).toEqual([{ brain: true }, { locked: true }]);
  });
});

describe('Calendar, Matrix, Archive', () => {
  it('calendar: 42 days, today marker, month navigation', async () => {
    const [c, ...notes] = calendarWidget.sample(1);
    const ops: unknown[] = [];
    render(
      <Calendar
        item={c as never}
        today="2026-01-14"
        locale="en-US"
        api={mockApi(c!, { children: notes, onOps: (o) => ops.push(o) }) as never}
      />,
    );
    expect(document.querySelectorAll('[data-jk-part="day"]')).toHaveLength(42);
    expect(document.querySelector('[data-today]')?.getAttribute('data-date')).toBe('2026-01-14');
    expect(screen.getByText('January 2026')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect((ops[0] as Array<{ data?: unknown }>)[0]!.data).toEqual({
      view: 'month',
      day: '2026-02-01',
      month: '2026-02',
    });
  });
  const cal = (data: Record<string, unknown>) => {
    const [c, ...notes] = calendarWidget.sample(1);
    const it = { ...c!, data: { ...c!.data, ...data } };
    const ops: Array<Array<{ id: string; data?: Record<string, unknown> }>> = [];
    const ui = (item: typeof it) => (
      <Calendar
        item={item as never}
        today="2026-01-14"
        locale="en-US"
        api={mockApi(item, { children: notes, onOps: (o) => ops.push(o as never) }) as never}
      />
    );
    return { it, notes, ops, ui };
  };
  it('calendar: a switcher with Year, Month, Week, Day; the arrows are named by the unit', async () => {
    const { ui, ops } = cal({ view: 'week', day: '2026-01-14' });
    render(ui({ ...cal({}).it, data: { ...cal({}).it.data, view: 'week', day: '2026-01-14' } }));
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['Year', 'Month', 'Week', 'Day']);
    expect(screen.getByRole('radio', { name: 'Week' })).toBeChecked();
    expect(screen.getByText('Jan 11 – 17, 2026')).toBeInTheDocument();
    expect(document.querySelectorAll('[data-jk-part="day"]')).toHaveLength(7);
    await userEvent.click(screen.getByRole('button', { name: 'Next week' }));
    expect(ops[0]![0]!.data).toEqual({ view: 'week', day: '2026-01-21', month: '2026-01' });
    await userEvent.click(screen.getByRole('radio', { name: 'Day' }));
    expect(ops[1]![0]!.data).toEqual({ view: 'day', day: '2026-01-14', month: '2026-01' });
    await userEvent.click(screen.getByRole('radio', { name: 'Year' }));
    expect(ops[2]![0]!.data).toMatchObject({ view: 'year' });
    expect(ops[2]!.slice(1).every((o) => o.data?.calAway === true)).toBe(true);
  });
  it('calendar: today is marked in the week, with the arrows and Today by the day view', async () => {
    const base = cal({}).it;
    const day = { ...base, data: { ...base.data, view: 'day', day: '2026-01-14' } };
    const { ops } = cal({});
    render(
      <Calendar
        item={day as never}
        today="2026-01-14"
        locale="en-US"
        api={mockApi(day, { onOps: (o) => ops.push(o as never) }) as never}
      />,
    );
    expect(screen.getByText('Wednesday, January 14, 2026')).toBeInTheDocument();
    expect(document.querySelectorAll('[data-jk-part="day"]')).toHaveLength(1);
    expect(document.querySelector('[data-today]')?.getAttribute('data-date')).toBe('2026-01-14');
    await userEvent.click(screen.getByRole('button', { name: 'Previous day' }));
    expect(ops[0]![0]!.data).toMatchObject({ day: '2026-01-13' });
  });
  it('calendar: the year shows twelve months, a dot on days with notes, a count per month; days and months open', async () => {
    const base = cal({}).it;
    const yr = { ...base, data: { ...base.data, view: 'year', day: '2026-01-14' } };
    const notes = [
      {
        id: 'a',
        type: 'sticky',
        x: 0,
        y: 0,
        w: 1,
        h: 1,
        data: { cal: { id: base.id, date: '2026-03-04', dx: 0, dy: 0 }, calAway: true },
      },
      {
        id: 'b',
        type: 'sticky',
        x: 0,
        y: 0,
        w: 1,
        h: 1,
        data: { cal: { id: base.id, date: '2026-03-09', dx: 0, dy: 0 }, calAway: true },
      },
    ];
    const ops: unknown[][] = [];
    render(
      <Calendar
        item={yr as never}
        today="2026-01-14"
        locale="en-US"
        api={mockApi(yr, { children: notes as never, onOps: (o) => ops.push(o) }) as never}
      />,
    );
    expect(screen.getByText('Click a day or a month to open it.')).toBeInTheDocument();
    expect(screen.getByText('2026', { selector: 'b' })).toBeInTheDocument();
    expect(document.querySelectorAll('[data-jk-part="month-card"]')).toHaveLength(12);
    expect(document.querySelectorAll('[data-jk-part="day"]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-jk-part="dot"]')).toHaveLength(2);
    expect(document.querySelector('[data-ym="2026-03"] [data-jk-part="month-count"]')?.textContent).toBe('2');
    expect(document.querySelector('[data-ym="2026-01"] [data-jk-part="month-count"]')).toBeNull();
    expect(document.querySelector('[data-ym="2026-01"] [data-today]')?.getAttribute('data-date')).toBe('2026-01-14');
    await userEvent.click(screen.getByRole('button', { name: 'Wednesday, March 4, 2026, 1 note' }));
    expect((ops[0]![0] as { data: unknown }).data).toEqual({ view: 'day', day: '2026-03-04', month: '2026-03' });
    await userEvent.click(screen.getByRole('button', { name: 'March' }));
    expect((ops[1]![0] as { data: unknown }).data).toEqual({ view: 'month', day: '2026-03-01', month: '2026-03' });
  });
  it('calendar: the view switcher moves with the arrow keys like Segmented', async () => {
    const { ui, ops } = cal({});
    render(ui(cal({}).it));
    screen.getByRole('radio', { name: 'Month' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect((ops[0]![0]!.data as { view: string }).view).toBe('week');
  });
  it('matrix: quadrants and zones with counts', () => {
    const [m, ...cards] = matrixWidget.sample(1);
    render(<Matrix item={m as never} api={mockApi(m!) as never} cards={cards} />);
    expect(document.querySelectorAll('[data-jk-part="zone"]')).toHaveLength(6);
    expect(screen.getByText('Do now')).toBeInTheDocument();
  });
  it('archive: count and highlight', () => {
    const [a, ...kids] = archiveWidget.sample(1);
    render(<ArchiveZone item={a as never} api={mockApi(a!, { children: kids }) as never} drop={{ tone: 'accept' }} />);
    expect(screen.getByText('3 put away')).toBeInTheDocument();
    expect(screen.getByText('Drop to put it away')).toBeInTheDocument();
  });
});
