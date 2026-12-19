// The `exec` board item: one type for every executive card (JK-64). `item.data` says which card and which variant;
// the data comes from the host (ExecHostProvider), or from `item.data.data` when there is no host. All interaction
// (move, resize, link, fold, dock) comes from the `card` preset: the card itself has none.
import { LayoutDashboard } from 'lucide-react';
import { card } from '../../board/core/model';
import type { Item } from '../../board/core/types';
import { defineWidget, type AnyWidgetDef, type BoardWidgetDef, type WidgetRenderProps } from '../../board/react/defs';
import { CardFrame } from '../data/CardFrame';
import { EXEC_CARDS, execCard } from './cards';
import { ExecCard } from './ExecCard';
import { SourceCard } from './parts/SourceCard';
import { useExecHost } from './host';
import { EXEC_KIND_SIZE, execViewSize } from './size';
import { resolveExecLabels } from './labels';
import type { AnyExecCardSpec, ExecCardState, ExecSource, ExecViewKind, TakeIndex, TreatmentId, Who } from './types';

/** `item.data` of an `exec` item. */
export interface ExecItemData extends Record<string, unknown> {
  /** Card id, `<persona>.<card>`. */
  card: string;
  /** Which take, 0 to 3. */
  take: TakeIndex;
  /** Which treatment. */
  display: TreatmentId;
  /** The card's data, used when no host answers for it (a self-contained board, a sample). */
  data?: unknown;
  /** Body state, used when no host answers for it. */
  state?: ExecCardState['state'];
  /** Owner, used when no host answers for it. */
  owner?: Who;
  /** Sources, used when no host answers for it. */
  sources?: ExecSource[];
  /** When the data was read, used when no host answers for it. */
  asOf?: number;
  /** Accessible name of the card, for a board that shows the same card and take more than once. */
  label?: string;
  /** A short visible caption after the title ("Take 2 · B"), for a board that compares variants side by side. */
  caption?: string;
  /**
   * Draws a source card instead of a card (JK-72): a connector's monogram tile, name, category, status and the cards it
   * feeds. `card`, `take` and `display` are then ignored.
   */
  source?: ExecSourceItem;
}

/** `item.data.source` of an `exec` item that draws a source card. */
export interface ExecSourceItem {
  /** Name of the integration. */
  name: string;
  /** What it fills, in a few words. */
  category: string;
  /** Two letters for the neutral tile. */
  monogram?: string;
  /** The logo slot. */
  logo?: string;
  /** Where it stands ("Mock"). */
  status: string;
  /** Titles of the cards it feeds. */
  feeds: string[];
}
/** An executive card on the board. */
export type ExecItem = Item<ExecItemData>;

const FALLBACK = EXEC_KIND_SIZE.stat;

const clampTake = (v: unknown): TakeIndex => (v === 1 || v === 2 || v === 3 ? v : 0);
const treatmentOf = (v: unknown): TreatmentId => (v === 'b' ? 'b' : 'a');

/** The kind of view a variant of a card draws, or undefined for an unknown card. */
export function execKindOf(
  cardId: string,
  take: TakeIndex,
  display: TreatmentId,
  specs: readonly AnyExecCardSpec[] = EXEC_CARDS,
): ExecViewKind | undefined {
  return execCard(cardId, specs)?.takes[take]?.kinds[display];
}

/**
 * The size to give a variant of a card. With the card's `data` it fits the content (nothing is cut off, up to the
 * tallest size a card is given, where its body scrolls); without, it is the default size of the kind of view.
 */
export function execCardSize(
  cardId: string,
  take: TakeIndex = 0,
  display: TreatmentId = 'a',
  specs: readonly AnyExecCardSpec[] = EXEC_CARDS,
  data?: unknown,
): { w: number; h: number } {
  const t = execCard(cardId, specs)?.takes[take];
  if (t && data !== undefined && data !== null) {
    try {
      return execViewSize(t[display](data));
    } catch {
      // a treatment that throws draws the error state: the default size will do
    }
  }
  const s = EXEC_KIND_SIZE[t?.kinds[display] ?? 'stat'];
  return { w: s.w, h: s.h };
}

function ExecRender({ item, api }: WidgetRenderProps<ExecItem>) {
  const host = useExecHost();
  const d = item.data ?? ({} as ExecItemData);
  if (d.source)
    return (
      <SourceCard
        name={d.source.name}
        category={d.source.category}
        monogram={d.source.monogram}
        logo={d.source.logo}
        status={d.source.status}
        feeds={d.source.feeds ?? []}
        folded={api.folded}
      />
    );
  const spec = execCard(d.card, host.specs ?? EXEC_CARDS);
  const labels = resolveExecLabels(host.labels);
  if (!spec)
    return (
      <CardFrame
        variant="tile"
        title={String(d.card ?? '')}
        state="empty"
        labels={{ empty: labels.unknownCard(String(d.card ?? '')) }}
        folded={api.folded}
      />
    );
  const data = host.dataFor?.(spec.id) ?? d.data;
  const onVariantChange = host.onVariantChange;
  const onRetry = host.onRetry;
  return (
    <ExecCard
      spec={spec}
      data={data}
      take={clampTake(d.take)}
      display={treatmentOf(d.display)}
      state={host.stateFor?.(spec.id) ?? d.state}
      owner={host.ownerOf?.(spec.id) ?? d.owner}
      sources={host.sourcesOf?.(spec.id) ?? d.sources}
      asOf={host.asOf?.(spec.id) ?? d.asOf}
      now={host.now?.()}
      locale={host.locale}
      timeZone={host.timeZone}
      labels={host.labels}
      folded={api.folded}
      label={typeof d.label === 'string' ? d.label : undefined}
      caption={typeof d.caption === 'string' ? d.caption : undefined}
      onRetry={onRetry ? () => onRetry(spec.id) : undefined}
      onVariantChange={onVariantChange ? (next) => onVariantChange(item.id, next) : undefined}
    />
  );
}

/** An exec widget declaration plus `sample()`: `item.data` for the first registered card, with no data (its empty state). */
export type ExecWidgetDef = BoardWidgetDef<ExecItem> & { sample: () => ExecItemData };

/**
 * The `exec` declaration. One type draws every card and every variant: which one is data on the item
 * (`card`, `take`, `display`), so a board of 272 variants registers one type, and adding a card never touches the
 * board. Capabilities come from the `card` preset; the smallest size follows the kind of view the variant draws.
 */
export const execWidget: ExecWidgetDef = Object.assign(
  defineWidget<ExecItem>({
    type: 'exec',
    title: 'Executive card',
    icon: LayoutDashboard as unknown as NonNullable<AnyWidgetDef['icon']>,
    category: 'data',
    render: ExecRender,
    caps: (item) => {
      const d = item.data ?? ({} as ExecItemData);
      if (d.source) return card({ min: { w: 220, h: 120 }, corner: { radius: 22 } });
      const kind = execKindOf(d.card, clampTake(d.take), treatmentOf(d.display));
      return card({ min: { ...(kind ? EXEC_KIND_SIZE[kind] : FALLBACK).min }, corner: { radius: 22 } });
    },
    create: (at) => ({
      x: at.x,
      y: at.y,
      ...execCardSize(EXEC_CARDS[0]?.id ?? ''),
      data: { card: EXEC_CARDS[0]?.id ?? '', take: 0, display: 'a' },
    }),
    menu: (api) => {
      const d = api.item.data ?? ({} as ExecItemData);
      const spec = d.source ? undefined : execCard(d.card);
      if (!spec) return [];
      const take = clampTake(d.take);
      const display = treatmentOf(d.display);
      return [
        ...spec.takes.map((t, i) => ({
          id: `exec-take-${i}`,
          label: `${i + 1}. ${t.label}`,
          disabled: i === take,
          run: () => api.update({ take: i as TakeIndex }, { label: 'Change take' }),
        })),
        {
          id: 'exec-treatment',
          label: display === 'a' ? 'Show the other way (B)' : 'Show the other way (A)',
          run: () => api.update({ display: display === 'a' ? 'b' : 'a' }, { label: 'Change treatment' }),
        },
      ];
    },
  }),
  {
    sample: (): ExecItemData => ({ card: EXEC_CARDS[0]?.id ?? '', take: 0, display: 'a' }),
  },
);

/** The executive card declarations, for a registry. */
export const execWidgets: ExecWidgetDef[] = [execWidget];
