import {
  forwardRef,
  useMemo,
  type ForwardedRef,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { useNow } from '../../internal/clock';
import { cx } from '../../internal/cx';
import { Segmented } from '../../primitives/Segmented';
import { AttentionPill } from '../data/AttentionPill';
import { CardFrame } from '../data/CardFrame';
import type { CardFrameAttention } from '../data/cardFrameContext';
import { isEmptyView } from './check';
import { ExecDisplay } from './ExecDisplay';
import { ExecSkeleton } from './ExecSkeleton';
import type { ExecFormatOptions } from './format';
import { resolveExecLabels, type ExecLabels } from './labels';
import { ProvenanceRow } from './parts/ProvenanceRow';
import type {
  ExecCardSpec,
  ExecCardState,
  ExecSource,
  ExecVariant,
  ExecView,
  TakeIndex,
  TreatmentId,
  Who,
} from './types';

export interface ExecCardProps<D = unknown> extends Omit<HTMLAttributes<HTMLElement>, 'title'>, ExecFormatOptions {
  /** The card. */
  spec: ExecCardSpec<D>;
  /** Its data, in the spec's schema. */
  data?: D;
  /** Which take, 0 to 3. Default 0. */
  take?: TakeIndex;
  /** Which treatment. Default `a`. */
  display?: TreatmentId;
  /** Body state. Default `ready` with data, else `empty`. A ready card whose view has nothing to draw shows its empty state. */
  state?: ExecCardState['state'];
  /** Who is accountable for the number. */
  owner?: Who | null;
  /** Where the data came from. */
  sources?: readonly ExecSource[];
  /** When the data was read, epoch ms. */
  asOf?: number | null;
  /** Current time, epoch ms. Default: the nearest `ClockProvider`, else the real clock. */
  now?: number;
  /** Visible strings. */
  labels?: Partial<ExecLabels>;
  /** Retry handler of the error state. The button shows only with it. */
  onRetry?: () => void;
  /** With it the header shows the take and treatment switch and calls this on a change. Hidden without it. */
  onVariantChange?: (next: ExecVariant) => void;
  /** Folded to its header. */
  folded?: boolean;
  /**
   * Accessible name of the card. Default: the title and the take ("Runway: Months of cash left"). Give one when a page
   * shows the same card and take more than once, so every card is a landmark with its own name.
   */
  label?: string;
  /** A short caption after the title, quiet ("Take 2 · B"), for a board that compares the variants side by side. */
  caption?: ReactNode;
}

/** A switch option: a short visible mark, with the full name as its tooltip and its accessible name. */
function SwitchLabel({ short, name }: { short: string; name: string }) {
  return (
    <>
      <span aria-hidden title={name}>
        {short}
      </span>
      <span className="sr-only">{name}</span>
    </>
  );
}

interface Drawn {
  view: ExecView | null;
  attention: CardFrameAttention;
  failed: boolean;
}

/**
 * One executive card: the `tile` frame, the take's label as subtitle, the display for
 * `spec.takes[take][display](data)`, and a provenance row (owner, sources, as of). It asks for attention only when the
 * spec's rule says so; a calm card is visually quiet. Loading, empty and error are the frame's own states, with a
 * loading placeholder shaped like the display and copy from the spec. Purely presentational: no data fetching, no drag
 * or resize code.
 */
function ExecCardInner<D>(
  {
    spec,
    data,
    take = 0,
    display = 'a',
    state,
    owner,
    sources,
    asOf,
    now: nowProp,
    labels,
    onRetry,
    onVariantChange,
    folded,
    label,
    caption,
    locale,
    timeZone,
    className,
    ...rest
  }: ExecCardProps<D>,
  ref: ForwardedRef<HTMLElement>,
) {
  const now = useNow(nowProp);
  const L = useMemo(() => resolveExecLabels(labels), [labels]);
  const t = spec.takes[take] ?? spec.takes[0];
  const wanted = state ?? (data === undefined || data === null ? 'empty' : 'ready');
  // a treatment or an attention rule that throws must not take the board down: the card shows its error state
  const drawn = useMemo<Drawn>(() => {
    if (wanted !== 'ready' || data === undefined || data === null)
      return { view: null, attention: 'calm', failed: false };
    try {
      return { view: t[display](data), attention: spec.attention(data), failed: false };
    } catch {
      return { view: null, attention: 'calm', failed: true };
    }
  }, [wanted, data, t, display, spec]);
  const body = drawn.failed
    ? 'error'
    : wanted === 'ready' && (!drawn.view || isEmptyView(drawn.view))
      ? 'empty'
      : wanted;
  const attention = body === 'ready' ? drawn.attention : 'calm';
  const hasFooter = !!owner || !!sources?.length || (asOf !== null && asOf !== undefined);
  return (
    <CardFrame
      ref={ref}
      variant="tile"
      label={label ?? `${spec.title}: ${t.label}`}
      attention={attention}
      folded={folded}
      data-jk-exec={spec.id}
      data-take={t.id}
      data-display={display}
      className={cx(className)}
      {...rest}
    >
      <CardFrame.Header
        title={spec.title}
        count={caption}
        subtitle={t.label}
        meta={spec.question}
        actions={
          attention === 'calm' ? undefined : <AttentionPill level={attention}>{L.attention[attention]}</AttentionPill>
        }
      />
      {onVariantChange && !folded && (
        <div data-jk-part="variant" data-jk-interactive="" data-nodrag="" className="jk-exec-switch">
          <Segmented
            size="sm"
            variant="thumb"
            aria-label={L.takes}
            value={String(spec.takes.indexOf(t))}
            options={spec.takes.map((k, i) => ({
              value: String(i),
              label: <SwitchLabel short={String(i + 1)} name={k.label} />,
            }))}
            onChange={(v) => onVariantChange({ take: Number(v) as TakeIndex, display })}
          />
          <Segmented
            size="sm"
            variant="thumb"
            aria-label={L.treatments}
            value={display}
            options={(['a', 'b'] as const).map((d) => ({
              value: d,
              label: <SwitchLabel short={L.treatment(d)} name={`${L.treatment(d)}: ${t.kinds[d]}`} />,
            }))}
            onChange={(v) => onVariantChange({ take: spec.takes.indexOf(t) as TakeIndex, display: v })}
          />
        </div>
      )}
      <CardFrame.Body
        state={body}
        fade={false}
        labels={{
          loading: L.loading,
          empty: spec.emptyText,
          error: spec.errorText ?? L.error(spec.title),
          retry: L.retry,
        }}
        onRetry={onRetry}
        skeleton={<ExecSkeleton kind={t.kinds[display]} />}
      >
        {drawn.view && (
          <ExecDisplay
            view={drawn.view}
            title={`${spec.title}: ${t.label}`}
            now={now}
            labels={L}
            locale={locale}
            timeZone={timeZone}
          />
        )}
      </CardFrame.Body>
      {hasFooter && (
        <CardFrame.Footer className="!py-2">
          <ProvenanceRow
            owner={owner}
            sources={sources}
            asOf={asOf}
            now={now}
            locale={locale}
            timeZone={timeZone}
            labels={L.provenance}
          />
        </CardFrame.Footer>
      )}
    </CardFrame>
  );
}

/** One executive card. See {@link ExecCardProps}. */
export const ExecCard = forwardRef(ExecCardInner) as <D = unknown>(
  props: ExecCardProps<D> & { ref?: Ref<HTMLElement> },
) => ReactElement;
