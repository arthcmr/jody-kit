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
import { Section } from './Section';
import { Calendar } from './Calendar';
import { ArchiveZone } from './ArchiveZone';
import { Matrix } from './Matrix';
import { SectionBar } from './SectionBar';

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
  it('task variant shows the stage and autonomy', () => {
    const [s, ...kids] = sectionWidget.sample(1);
    render(<Section item={s as never} api={mockApi(s!, { children: kids }) as never} />);
    expect(screen.getByText('· Jody is working')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ask first' })).toBeInTheDocument();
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
    expect((ops[0] as Array<{ data?: unknown }>)[0]!.data).toEqual({ month: '2026-02' });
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
