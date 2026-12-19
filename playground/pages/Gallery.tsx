// A grid generated from the registry: every item and widget type, empty and filled, at its default size, with its type
// name and a summary of its capabilities. Each tile is a tiny read-only board, so containers show their children and
// every type renders through the same path as on a real board.
import { useCallback, useMemo, useState } from 'react';
import type { AnyWidgetDef, BoardRuntime, Capabilities, Item } from 'jody-kit/board';
import { containerItems, mediaItems, noteItems, sampleDoc, sampleEdge } from 'jody-kit/items';
import { cardWidgets, dataWidgets } from 'jody-kit/widgets';
import { FIXED_NOW } from 'jody-kit/fixtures';
import { PlaygroundBoard } from '../board/PlaygroundBoard';
import { capsSummary } from './MasterBoard';

type Unit = 'Notes' | 'Containers' | 'Media' | 'Data widgets' | 'Cards';
interface Entry {
  unit: Unit;
  def: AnyWidgetDef;
  empty: Item[] | null;
  filled: Item[];
}

const ORIGIN = { x: 0, y: 0 };

/** The item a declaration makes for a new, empty card at its default size. */
function emptyOf(def: AnyWidgetDef, id: string, fallback: { w: number; h: number }): Item[] | null {
  if (def.type === 'edge') return null;
  const made = (def.create?.(ORIGIN) ?? {}) as Partial<Item>;
  if (def.type === 'stroke') return [{ id, type: 'stroke', x: 0, y: 0, w: 180, h: 60, data: { points: [], width: 3 } }];
  const geo = { x: 0, y: 0, w: made.w ?? fallback.w, h: made.h ?? fallback.h };
  return [{ ...(made as object), ...geo, id, type: def.type, born: 0, data: { ...(made.data ?? {}) } } as Item];
}

function entries(): Entry[] {
  const out: Entry[] = [];
  for (const def of noteItems) {
    const filled = def.sample(`gallery-${def.type}`).map((it) => ({ ...it, born: 0 }));
    const own = filled.find((i) => i.type === def.type)!;
    // a sticker is drawn on its card; empty means a fresh sticker on the same card
    const empty =
      def.type === 'sticker'
        ? [
            filled[0]!,
            ...(emptyOf(def, 'empty-sticker', own) ?? []).map((s) => ({
              ...s,
              x: own.x,
              y: own.y,
              parent: own.parent,
            })),
          ]
        : emptyOf(def, `empty-${def.type}`, own);
    out.push({
      unit: 'Notes',
      def,
      empty,
      filled:
        def.type === 'sticky' ? filled.filter((i) => !i.id.endsWith('-note') && !i.id.endsWith('-small')) : filled,
    });
  }
  for (const def of containerItems) {
    const filled = def.sample(`gallery-${def.type}`, ORIGIN, `g-${def.type}`);
    out.push({ unit: 'Containers', def, empty: [filled[0]!], filled });
  }
  for (const def of mediaItems) {
    if (def.type === 'edge') {
      const a = { ...sampleDoc('ga'), id: 'ga', x: 0, y: 0, born: 0 };
      const b = { ...sampleDoc('gb'), id: 'gb', x: 600, y: 0, born: 0 };
      out.push({
        unit: 'Media',
        def,
        empty: null,
        filled: [a, b, { ...sampleEdge('g', 'ga', 'gb'), data: { from: 'ga', to: 'gb', fs: 'e', ts: 'w' } }] as Item[],
      });
      continue;
    }
    const s = { ...def.sample(`gallery-${def.type}`), x: 0, y: 0, born: 0 };
    out.push({ unit: 'Media', def, empty: emptyOf(def, `empty-${def.type}`, s), filled: [s] });
  }
  for (const def of dataWidgets) {
    const s = def.sample(`gallery-${def.type}`, FIXED_NOW);
    const id = `g-${def.type}`;
    const kind = def.kind ?? 'note';
    out.push({
      unit: 'Data widgets',
      def,
      empty: [
        {
          id: `e-${def.type}`,
          type: def.type,
          x: 0,
          y: 0,
          w: s.w,
          h: s.h,
          born: 0,
          data: { kind, title: def.title, status: 'empty', data: null },
        },
      ],
      filled: [{ id, type: def.type, x: 0, y: 0, w: s.w, h: s.h, born: 0, data: s.data }],
    });
  }
  for (const def of cardWidgets) {
    const made = (def.create?.(ORIGIN) ?? {}) as Partial<Item>;
    const size = { w: made.w ?? 320, h: made.h ?? 240 };
    out.push({
      unit: 'Cards',
      def,
      empty: emptyOf(def, `e-${def.type}`, size),
      filled: [
        {
          id: `g-${def.type}`,
          type: def.type,
          x: 0,
          y: 0,
          ...size,
          born: 0,
          data: def.sample(`gallery-${def.type}`, FIXED_NOW),
        },
      ],
    });
  }
  return out;
}

function capsOf(def: AnyWidgetDef, item: Item): Capabilities {
  return typeof def.caps === 'function' ? def.caps(item) : def.caps;
}

const TILE = { position: 'absolute', inset: 0 } as const;
const SETTINGS = { minZoom: 0.05, cull: false } as const;

function Tile({ items, label }: { items: Item[]; label: string }) {
  const onReady = useCallback((rt: BoardRuntime) => {
    requestAnimationFrame(() => rt.camera.fit(undefined, { padding: 16, maxZoom: 1, animate: false }));
  }, []);
  return (
    <figure className="m-0 flex flex-col gap-1">
      <div className="relative h-[240px] overflow-hidden rounded-xl bg-[var(--canvas)] ring-1 ring-[var(--pline)]">
        <PlaygroundBoard
          items={items}
          readOnly
          handles={false}
          menu={false}
          selectionBar={false}
          settings={SETTINGS}
          onReady={onReady}
          aria-label={label}
          style={TILE}
        />
      </div>
      <figcaption className="text-[11.5px] text-ink-3">{label}</figcaption>
    </figure>
  );
}

export function Gallery() {
  const list = useMemo(entries, []);
  const units = [...new Set(list.map((e) => e.unit))];
  const [unit, setUnit] = useState<Unit | 'All'>('All');
  const shown = list.filter((e) => unit === 'All' || e.unit === unit);
  return (
    <section className="flex flex-col gap-4" data-pg="gallery">
      <div role="tablist" aria-label="Units" className="flex flex-wrap items-center gap-1">
        {(['All', ...units] as const).map((u) => (
          <button
            key={u}
            type="button"
            role="tab"
            aria-selected={unit === u}
            onClick={() => setUnit(u)}
            className={`focus-ring rounded-full px-3 py-1.5 text-[13px] ${unit === u ? 'bg-[var(--acc)] text-[var(--accent-fg)]' : 'bg-paper text-ink-2 ring-1 ring-[var(--pline)] hover:bg-paper-2'}`}
          >
            {u}
          </button>
        ))}
        <span className="ml-2 text-[12px] text-ink-3">{list.length} types</span>
      </div>
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr))]">
        {shown.map((e) => {
          const own = e.filled.find((i) => i.type === e.def.type) ?? e.filled[0]!;
          return (
            <article
              key={e.def.type}
              data-gallery-type={e.def.type}
              className="flex flex-col gap-2 rounded-2xl bg-paper p-3 ring-1 ring-[var(--pline)]"
            >
              <header className="flex items-baseline gap-2">
                <h3 className="font-mono text-[13px] font-semibold text-ink">{e.def.type}</h3>
                <span className="text-[12px] text-ink-2">{e.def.title}</span>
                <span className="ml-auto text-[11px] text-ink-3">{e.unit}</span>
              </header>
              <ul className="flex flex-wrap gap-1" aria-label="Capabilities">
                {capsSummary(capsOf(e.def, own)).map((c) => (
                  <li key={c} className="rounded-full bg-paper-2 px-2 py-0.5 text-[11px] text-ink-2">
                    {c}
                  </li>
                ))}
              </ul>
              <div className="grid grid-cols-2 gap-2">
                {e.empty ? (
                  <Tile
                    items={e.empty}
                    label={`Empty, ${e.empty.find((i) => i.type === e.def.type)?.w ?? own.w}x${e.empty.find((i) => i.type === e.def.type)?.h ?? own.h}`}
                  />
                ) : (
                  <p className="self-center text-[12px] text-ink-3">No empty state (drawn between two cards)</p>
                )}
                <Tile items={e.filled} label={`Filled, ${own.w}x${own.h}`} />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
