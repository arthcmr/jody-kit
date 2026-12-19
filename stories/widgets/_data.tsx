// Story helpers for the data widgets: fixture-backed data per kind and a board-free host that renders a widget's
// board declaration with mockApi, keeping its own item state so the controls work.
import { useState, type CSSProperties } from 'react';
import {
  FIXED_NOW,
  FIXED_TIME_ZONE,
  HOUR,
  briefItems,
  checklist,
  files,
  inbox,
  kpis,
  links,
  listItems,
  meetings,
  notes,
  progressItems,
  tableData,
  timeline,
} from 'jody-kit/fixtures';
import { mockApi } from '../../src/board/react/mockApi';
import { createDataWidgets, type DataWidgetData, type DataWidgetItem, type RendererName } from 'jody-kit/widgets';

export const NOW = FIXED_NOW;
export const TZ = FIXED_TIME_ZONE;

/** Filled `item.data` for a kind, from the seeded fixtures. */
export function fixtureData(kind: RendererName): DataWidgetData {
  const ok = (view: Record<string, unknown>, ai?: Record<string, unknown>, name = '') => ({
    recipe: {
      name,
      renderer: kind,
      empty: { disconnected: 'Connect a source to see this.', empty: 'Nothing here yet.' },
    },
    data: { view, ...(ai ? { ai } : {}) },
    status: 'ok' as const,
    dataAt: NOW - 4 * 60000,
  });
  switch (kind) {
    case 'timeline':
      return { kind, ...ok({ events: timeline(5) }, undefined, 'Today') };
    case 'meetings':
      return {
        kind,
        ...ok(
          {
            events: meetings(4)
              .filter((m) => m.end > NOW)
              .slice(0, 4)
              .map((m, i) => ({ ...m, start: NOW + (0.4 + i * 1.5) * HOUR, end: NOW + (0.9 + i * 1.5) * HOUR })),
          },
          undefined,
          'Meetings',
        ),
      };
    case 'inbox':
      return { kind, ...ok({ threads: inbox(5) }, undefined, 'Inbox') };
    case 'brief': {
      const b = briefItems(3);
      return {
        kind,
        ...ok(
          {},
          {
            headline: 'Three things need you **before noon**.',
            bullets: b.map((x) => `${x.title}. ${x.meta}`),
            ask: 'Want me to draft the replies?',
          },
          'Brief',
        ),
      };
    }
    case 'checklist':
      return { kind, ...ok({ items: checklist(5) }, undefined, 'This week') };
    case 'list':
      return { kind, ...ok({ items: listItems(4) }, undefined, 'Waiting on') };
    case 'note':
      return {
        kind,
        ...ok({ text: `${notes(1)[0]!.text}\n- Keep Friday clear\n- **Ship** the pricing page` }, undefined, 'Focus'),
      };
    case 'links':
      return { kind, ...ok({ links: links(4).map((l) => ({ title: l.title, url: l.url })) }, undefined, 'Links') };
    case 'kpi': {
      const k = kpis(1)[0]!;
      return {
        kind,
        ...ok({ kpi: { value: k.display, label: k.label, delta: k.delta, spark: k.spark } }, undefined, k.label),
      };
    }
    case 'progress':
      return { kind, ...ok({ rows: progressItems(4) }, undefined, 'Goals') };
    case 'table': {
      const t = tableData(6, 4);
      return {
        kind,
        ...ok(
          {
            table: {
              columns: t.columns.map((c) => c.name),
              rows: t.rows.map((r) => t.columns.map((c) => (r.cells[c.id]?.startsWith('=') ? '…' : r.cells[c.id]))),
            },
          },
          undefined,
          t.title,
        ),
      };
    }
    case 'files': {
      const f = files(5);
      const kindOf = (k: string) => (k === 'slides' ? 'slides' : k === 'code' || k === 'zip' ? 'file' : k);
      return {
        kind,
        view: 'summary',
        added: [
          {
            id: 'added-1',
            src: 'link',
            title: 'Pricing research',
            url: 'https://www.example.org/pricing',
            kind: 'link',
          },
        ],
        ...ok(
          {
            files: f.map((x, i) => ({
              id: x.id,
              name: x.name,
              kind: kindOf(x.kind),
              url: x.url,
              meeting: i === 0,
              modified_at: x.updated,
            })),
          },
          undefined,
          'Relevant files',
        ),
      };
    }
  }
}

/** Empty data for a kind (ready, nothing in it). */
export function emptyData(kind: RendererName): DataWidgetData {
  const d = fixtureData(kind);
  return { ...d, data: { view: {} }, added: [] };
}

export interface HostProps {
  kind: RendererName;
  data: DataWidgetData;
  width?: number;
  height?: number;
  docked?: boolean;
  folded?: boolean;
}

const defs = createDataWidgets({ now: () => NOW, timeZone: TZ, locale: 'en-US' });

/** Renders the kind's board declaration with mockApi and keeps the item in state. */
export function WidgetHost({ kind, data, width = 420, height = 360, docked, folded }: HostProps) {
  const def = defs.find((d) => d.type === `widget-${kind}`)!;
  const [item, setItem] = useState<DataWidgetItem>({
    id: `story-${kind}`,
    type: def.type,
    x: 0,
    y: 0,
    w: width,
    h: height,
    fold: folded,
    data,
  });
  const Render = def.render;
  const box: CSSProperties = { width, height: item.fold ? undefined : height };
  return (
    <div style={box} data-docked={docked ? '' : undefined}>
      <Render item={item} api={mockApi(item, { onChange: setItem, docked, caps: { dock: { width: 420 } } })} />
    </div>
  );
}
