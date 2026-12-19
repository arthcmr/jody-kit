import { forwardRef, useId, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx';

/** `grid` is the Inspector property row (label column, value). `split` is the settings row (label and hint left, control right). */
export type KeyValueLayout = 'grid' | 'split';

export interface KeyValueRowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The label, muted in `grid`, strong in `split`. */
  label: ReactNode;
  /** Small help text under the label (`split` layout). */
  hint?: ReactNode;
  /** The value, or the control in `split`. */
  children?: ReactNode;
  /** Layout. Defaults to `grid`. */
  layout?: KeyValueLayout;
  /** Width of the label column in `grid`: a number is px. Defaults to 92. */
  labelWidth?: number | string;
  /** Draws a rule above the row (not on the first child), like `divide-y`. */
  divided?: boolean;
  /** Renders nothing when the value is empty, as the Inspector does. */
  hideEmpty?: boolean;
}

/** Label and value pair. Unifies the Inspector property row and the settings row. */
export const KeyValueRow = forwardRef<HTMLDivElement, KeyValueRowProps>(function KeyValueRow(
  { label, hint, children, layout = 'grid', labelWidth, divided, hideEmpty, className, style, ...rest },
  ref,
) {
  const id = useId();
  if (hideEmpty && (children == null || children === '' || children === false)) return null;
  const rule = divided && 'border-t border-[color:var(--pline)] first:border-t-0';
  const vars =
    labelWidth != null
      ? ({ '--kv-w': typeof labelWidth === 'number' ? `${labelWidth}px` : labelWidth } as CSSProperties)
      : undefined;
  if (layout === 'split') {
    return (
      <div
        ref={ref}
        role="group"
        aria-labelledby={id}
        data-jk="key-value-row"
        data-layout="split"
        className={cx('flex items-center gap-3 py-2.5', rule, className)}
        style={{ ...vars, ...style }}
        {...rest}
      >
        <div className="min-w-0 flex-1">
          <div id={id} data-jk-part="label" className="text-[13.5px] font-medium text-ink">
            {label}
          </div>
          {hint != null && (
            <div data-jk-part="hint" className="mt-0.5 text-[12.5px] leading-snug text-[color:var(--mute)]">
              {hint}
            </div>
          )}
        </div>
        <div data-jk-part="value" className="flex shrink-0 items-center gap-2">
          {children}
        </div>
      </div>
    );
  }
  return (
    <div
      ref={ref}
      role="group"
      aria-labelledby={id}
      data-jk="key-value-row"
      data-layout="grid"
      className={cx('grid grid-cols-[var(--kv-w,92px)_1fr] items-baseline gap-2 py-1.5 text-[13px]', rule, className)}
      style={{ ...vars, ...style }}
      {...rest}
    >
      <span id={id} data-jk-part="label" className="text-[color:var(--mute)]">
        {label}
      </span>
      <span data-jk-part="value" className="min-w-0 break-words">
        {children}
      </span>
    </div>
  );
});
