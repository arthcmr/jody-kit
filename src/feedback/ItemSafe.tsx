import { useMemo, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { memoryStorage } from '../internal/storage';
import { cx } from '../internal/cx';
import { Boundary, type BoundaryReporting } from './Boundary';

/** Visible strings. */
export interface ItemSafeLabels {
  /** The message in the placeholder. */
  message: string;
  /** Retry button. */
  retry: string;
  /** Remove button. */
  remove: string;
}

const DEFAULT_LABELS: ItemSafeLabels = {
  message: 'This card could not be shown',
  retry: 'Try again',
  remove: 'Remove',
};

export interface ItemSafeProps extends BoundaryReporting {
  /** The item's id, kept in the crash record and passed to `onRemove`. */
  id?: string;
  /** The item's type ("sticky"), for the crash record. */
  type?: string;
  /** Called by the Remove button. Without it the button is not shown. */
  onRemove?: (id: string | undefined) => void;
  /** When any of these changes after an error, the item is drawn again. */
  resetKeys?: readonly unknown[];
  /** Visible strings. */
  labels?: Partial<ItemSafeLabels>;
  /** Extra classes on the placeholder. */
  className?: string;
  /** Inline style on the placeholder. */
  style?: CSSProperties;
  /** The item to protect. */
  children?: ReactNode;
}

const stop = (e: PointerEvent | MouseEvent) => e.stopPropagation();

/**
 * Wraps one board item. If it throws, a dashed placeholder fills the item's container (100% by 100%, at least 120 by 56)
 * with Try again and Remove buttons; the rest of the board keeps working.
 */
export function ItemSafe({
  id,
  type,
  onRemove,
  resetKeys,
  labels,
  className,
  style,
  onError,
  onReload,
  storage,
  children,
}: ItemSafeProps) {
  const store = useMemo(() => storage ?? memoryStorage(), [storage]);
  const l = { ...DEFAULT_LABELS, ...labels };
  return (
    <Boundary
      where={`board item (${type || 'unknown'})`}
      extra={{ id: id ?? null, type: type ?? null }}
      resetKeys={resetKeys}
      onError={onError}
      onReload={onReload}
      storage={store}
      fallback={({ reset }) => (
        <div
          data-jk="item-safe"
          data-broken=""
          role="group"
          aria-label={l.message}
          className={cx('jk-item-safe', className)}
          style={style}
        >
          <span>{l.message}</span>
          <span className="jk-item-safe-actions">
            <button
              type="button"
              data-nodrag
              data-jk-part="retry"
              className="jk-item-safe-btn tap focus-ring"
              onPointerDown={stop}
              onClick={(e) => {
                e.stopPropagation();
                reset();
              }}
            >
              {l.retry}
            </button>
            {onRemove && (
              <button
                type="button"
                data-nodrag
                data-quiet=""
                data-jk-part="remove"
                className="jk-item-safe-btn tap focus-ring"
                onPointerDown={stop}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(id);
                }}
              >
                {l.remove}
              </button>
            )}
          </span>
        </div>
      )}
    >
      {children}
    </Boundary>
  );
}
