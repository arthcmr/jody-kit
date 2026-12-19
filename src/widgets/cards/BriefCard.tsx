import { forwardRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../internal/cx';
import { useControllable } from '../../internal/controllable';
import { JodyOrb } from '../../primitives/JodyOrb';
import { Skeleton } from '../../primitives/Skeleton';

/** One filter chip of the brief card. A row shows under a filter when its `kind` equals the filter `key`. */
export interface BriefFilter {
  /** Stable key. The key `all` (see `allKey`) shows every row. */
  key: string;
  /** Chip label. */
  label: ReactNode;
}

/** One row of the brief card. */
export interface BriefItem {
  /** Stable id. */
  id: string;
  /** Row title, wraps to more lines. */
  title: ReactNode;
  /** Sub line under the title, for example "From Maya · Finance". */
  meta?: ReactNode;
  /** Group the row belongs to, matched against the filter keys. */
  kind?: string;
  /** Label of the outlined pill button. No label, no button. */
  action?: string;
  /** Row already handled: faded, button reads "Done". */
  done?: boolean;
}

/** The call to action at the bottom. */
export interface BriefCta {
  /** Button label. */
  label: ReactNode;
  /** Called on click. */
  onClick?: () => void;
  /** Label after the first click (the original toggles to "Brief started"). Without it the label never changes. */
  toggledLabel?: ReactNode;
}

/** Visible strings of the brief card. */
export interface BriefCardLabels {
  /** Link next to the fold button. */
  seeAll: string;
  /** Accessible name of the fold button when the card is open. */
  fold: string;
  /** Accessible name of the fold button when the card is folded. */
  unfold: string;
  /** Row button label after the action ran. */
  done: string;
  /** Group label of the filter chips. */
  filters: string;
  /** Shown when there is nothing to list. */
  empty: string;
  /** Retry button of the error state. */
  retry: string;
  /** Accessible name of the loading state. */
  loading: string;
}

const DEFAULT_LABELS: BriefCardLabels = {
  seeAll: 'See all',
  fold: 'Fold',
  unfold: 'Open',
  done: 'Done',
  filters: 'Filter',
  empty: 'Nothing needs you right now.',
  retry: 'Try again',
  loading: 'Loading',
};

export interface BriefCardProps extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'onChange'> {
  /** Heading. Defaults to "{n} things need you" from the open rows. */
  title?: ReactNode;
  /** Name next to the orb. Defaults to "Jody". */
  author?: ReactNode;
  /** Line under the name, for example "Today · 9:41". */
  timeLabel?: ReactNode;
  /** Replaces the orb. */
  avatar?: ReactNode;
  /** Filter chips. Leave empty for no chip row. */
  filters?: BriefFilter[];
  /** Key of the filter that shows every row. Defaults to `all`. */
  allKey?: string;
  /** Selected filter key (controlled). Uncontrolled starts on the first filter. */
  filter?: string;
  /** Called when a chip is picked. */
  onFilterChange?: (key: string) => void;
  /** Rows. */
  items?: BriefItem[];
  /** Called when a row button is pressed. */
  onAction?: (item: BriefItem) => void;
  /** Fade the row and print "Done" after its button was pressed (default true). Rows with `done` are always faded. */
  markDone?: boolean;
  /** Called when "See all" is pressed. */
  onSeeAll?: () => void;
  /** Hide the "See all" link. */
  hideSeeAll?: boolean;
  /** Bottom call to action. Omit for none. */
  cta?: BriefCta | null;
  /** Folded to the 72px bar (controlled). */
  folded?: boolean;
  /** Called when the fold button is pressed. */
  onFoldChange?: (folded: boolean) => void;
  /** Loading state: placeholder rows. */
  loading?: boolean;
  /** Error state: the message. A string, or `true` for the default text. */
  error?: ReactNode;
  /** Called by the retry button of the error state. */
  onRetry?: () => void;
  /** Drop shadow, for use outside a board (a board draws its own). */
  raised?: boolean;
  /** Strings, English defaults. */
  labels?: Partial<BriefCardLabels>;
}

/** "3 things need you", "1 thing needs you", "Nothing needs you". */
export function briefTitle(n: number): string {
  if (n <= 0) return 'Nothing needs you';
  return n === 1 ? '1 thing needs you' : `${n} things need you`;
}

function Chevron({ up }: { up: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
    </svg>
  );
}

/**
 * The "3 things need you" card (jody-app cursors/TestCard.jsx): orb, name and time, "See all", a round fold button, heading,
 * filter chips, rows with an outlined pill button, and a black call to action. Folded it is a 72px bar. It fills its box and
 * flexes with the width; under 260px a container query stacks the row actions.
 */
export const BriefCard = forwardRef<HTMLElement, BriefCardProps>(function BriefCard(
  {
    title,
    author = 'Jody',
    timeLabel,
    avatar,
    filters,
    allKey = 'all',
    filter: filterProp,
    onFilterChange,
    items = [],
    onAction,
    markDone = true,
    onSeeAll,
    hideSeeAll,
    cta,
    folded: foldedProp,
    onFoldChange,
    loading,
    error,
    onRetry,
    raised,
    labels: labelsProp,
    className,
    ...rest
  },
  ref,
) {
  const labels = { ...DEFAULT_LABELS, ...labelsProp };
  const [filter, setFilter] = useControllable<string>({
    value: filterProp,
    defaultValue: filters?.[0]?.key ?? allKey,
    onChange: onFilterChange,
  });
  const [folded, setFolded] = useControllable<boolean>({
    value: foldedProp,
    defaultValue: false,
    onChange: onFoldChange,
  });
  const [pressed, setPressed] = useState<ReadonlySet<string>>(() => new Set());
  const [started, setStarted] = useState(false);

  const isDone = (it: BriefItem) => !!it.done || pressed.has(it.id);
  const left = items.filter((it) => !isDone(it)).length;
  const heading = title ?? briefTitle(left);
  const visible = items.filter(
    (it) => !filters?.length || filter === allKey || it.kind?.toLowerCase() === filter.toLowerCase(),
  );
  const hasError = error !== undefined && error !== null && error !== false;
  const orb = avatar ?? <JodyOrb size={32} className="jk-brief-orb" />;

  const common = {
    ref,
    'data-jk': 'brief-card',
    'data-raised': raised ? 'true' : undefined,
    className: cx('jk-brief', className),
  } as const;

  if (folded) {
    return (
      <section {...common} data-folded="true" aria-label={typeof heading === 'string' ? heading : 'Brief'} {...rest}>
        {orb}
        <div className="jk-brief-ft" data-jk-part="folded-text">
          <b>{author}</b>
          <span>{heading}</span>
        </div>
        <button
          type="button"
          className="jk-brief-ex"
          data-nodrag
          data-jk-part="fold"
          title={labels.unfold}
          aria-label={labels.unfold}
          aria-expanded="false"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setFolded(false);
          }}
        >
          <Chevron up={false} />
        </button>
      </section>
    );
  }

  return (
    <section {...common} aria-label={typeof heading === 'string' ? heading : 'Brief'} {...rest}>
      <div className="jk-brief-head" data-jk-part="header">
        {orb}
        <div>
          <b className="jk-brief-author">{author}</b>
          {timeLabel != null && <small className="jk-brief-time">{timeLabel}</small>}
        </div>
        {!hideSeeAll && (
          <button
            type="button"
            className="jk-brief-see"
            data-nodrag
            data-jk-part="see-all"
            onClick={() => onSeeAll?.()}
          >
            {labels.seeAll}
          </button>
        )}
        <button
          type="button"
          className="jk-brief-ex"
          data-nodrag
          data-jk-part="fold"
          title={labels.fold}
          aria-label={labels.fold}
          aria-expanded="true"
          style={hideSeeAll ? { marginLeft: 'auto' } : undefined}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setFolded(true);
          }}
        >
          <Chevron up />
        </button>
      </div>
      <h3 className="jk-brief-title" data-jk-part="title">
        {heading}
      </h3>
      {filters && filters.length > 0 && (
        <div className="jk-brief-chips" role="group" aria-label={labels.filters} data-jk-part="filters">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              data-nodrag
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}
      {loading ? (
        <div role="status" aria-label={labels.loading} data-jk-part="loading">
          <ul className="jk-brief-list" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <li key={i} className="jk-brief-skel" aria-hidden="true">
                <Skeleton width={`${[62, 74, 55][i]}%`} height={13} />
                <Skeleton width={`${[40, 48, 36][i]}%`} height={11} />
              </li>
            ))}
          </ul>
        </div>
      ) : hasError ? (
        <div className="jk-brief-note" role="alert" data-jk-part="error">
          <span>{error === true ? 'Could not load this.' : error}</span>
          {onRetry && (
            <button type="button" className="jk-brief-act" data-nodrag onClick={onRetry}>
              {labels.retry}
            </button>
          )}
        </div>
      ) : visible.length === 0 ? (
        <p className="jk-brief-note" data-jk-part="empty">
          <span>{labels.empty}</span>
        </p>
      ) : (
        <ul className="jk-brief-list" data-jk-part="list">
          {visible.map((it) => {
            const done = isDone(it);
            return (
              <li key={it.id} className="jk-brief-row" data-done={done ? 'true' : undefined} data-kind={it.kind}>
                <p>
                  {it.title}
                  {it.meta != null && <span>{it.meta}</span>}
                </p>
                {it.action && (
                  <button
                    type="button"
                    className="jk-brief-act"
                    data-nodrag
                    onClick={() => {
                      if (done) return;
                      if (markDone) setPressed((s) => new Set(s).add(it.id));
                      onAction?.(it);
                    }}
                  >
                    {done ? labels.done : it.action}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {cta && (
        <button
          type="button"
          className="jk-brief-main"
          data-nodrag
          data-jk-part="cta"
          onClick={() => {
            if (cta.toggledLabel != null) setStarted((s) => !s);
            cta.onClick?.();
          }}
        >
          {started && cta.toggledLabel != null ? cta.toggledLabel : cta.label}
        </button>
      )}
    </section>
  );
});
