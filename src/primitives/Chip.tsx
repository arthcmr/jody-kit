import { forwardRef, type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react';
import { cx } from '../internal/cx';
import { GlyphX } from './_glyphs';

/** Height in px: 28 compact, 34 default. */
export type ChipSize = 28 | 34;

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** The label. */
  children: ReactNode;
  /** Selected state: ink fill, and `aria-pressed` is set. Leave undefined for a plain action chip. */
  selected?: boolean;
  /** Small count after the label. */
  count?: number | string;
  /** Leading icon. */
  icon?: ReactNode;
  /** Height: 28 or 34. Defaults to 34. */
  size?: ChipSize;
  /** Shows a remove button. The chip then renders as a group of two buttons. */
  onRemove?: () => void;
  /** Accessible name of the remove button. Defaults to "Remove". */
  removeLabel?: string;
}

/** Pill chip: idle is white with a border, selected is the ink fill (the brief card and `.jd-chip` looks). */
export const Chip = forwardRef<HTMLElement, ChipProps>(function Chip(
  { children, selected, count, icon, size = 34, onRemove, removeLabel = 'Remove', className, type = 'button', ...rest },
  ref,
) {
  const content = (
    <>
      {icon}
      {children}
      {count !== undefined && count !== '' && (
        <small data-jk-part="count" className="jk-chip-count">
          {count}
        </small>
      )}
    </>
  );
  const dataSelected = selected ? 'true' : undefined;
  if (!onRemove) {
    return (
      <button
        ref={ref as Ref<HTMLButtonElement>}
        type={type}
        data-jk="chip"
        data-size={size}
        data-selected={dataSelected}
        aria-pressed={selected === undefined ? undefined : selected}
        className={cx('jk-chip focus-ring', className)}
        {...rest}
      >
        {content}
      </button>
    );
  }
  const { disabled, onClick, ...mainRest } = rest;
  return (
    <span
      ref={ref as Ref<HTMLSpanElement>}
      role="group"
      data-jk="chip"
      data-size={size}
      data-selected={dataSelected}
      data-removable="true"
      className={cx('jk-chip', className)}
    >
      <button
        type={type}
        disabled={disabled}
        onClick={onClick}
        aria-pressed={selected === undefined ? undefined : selected}
        className="jk-chip-main focus-ring"
        {...mainRest}
      >
        {content}
      </button>
      <button
        type="button"
        disabled={disabled}
        aria-label={removeLabel}
        onClick={onRemove}
        className="jk-chip-x focus-ring"
      >
        <GlyphX size={12} />
      </button>
    </span>
  );
});
