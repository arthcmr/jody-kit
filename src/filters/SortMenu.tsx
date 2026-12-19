import { ArrowUpDown } from 'lucide-react';
import { Menu, type MenuEntry } from '../overlays';
import type { SortValue } from './model';

export interface SortOption {
  /** Id reported in `SortValue.key`. */
  id: string;
  /** Visible label. */
  label: string;
  /** Direction used the first time this option is chosen (default `asc`). */
  defaultDir?: 'asc' | 'desc';
}

export interface SortMenuProps {
  /** The sort choices. */
  options: ReadonlyArray<SortOption>;
  /** Current sort, or null for the default order. */
  value: SortValue | null;
  /** Called with the next sort, or null when "Default order" is chosen. */
  onChange: (value: SortValue | null) => void;
  /** Visible strings. */
  labels?: {
    /** Button text before the current choice (default "Sort"). */
    sort?: string;
    /** Text of the clear row (default "Default order"). */
    none?: string;
    /** Heading above the direction rows (default "Direction"). */
    direction?: string;
    asc?: string;
    desc?: string;
  };
  /** Menu side and alignment (default `bottom-start`). */
  placement?: 'bottom-start' | 'bottom-end';
  /** Classes for the trigger. */
  className?: string;
}

/**
 * A sort button opening a menu: one radio row per option, a direction pair, and a way back to the default order. On
 * phones the menu becomes an action sheet.
 */
export function SortMenu({ options, value, onChange, labels, placement = 'bottom-start', className }: SortMenuProps) {
  const L = {
    sort: 'Sort',
    none: 'Default order',
    direction: 'Direction',
    asc: 'Ascending',
    desc: 'Descending',
    ...labels,
  };
  const current = value ? options.find((o) => o.id === value.key) : undefined;
  const items: MenuEntry[] = [
    ...options.map((o): MenuEntry => ({
      type: 'radio',
      id: `sort-${o.id}`,
      label: o.label,
      checked: value?.key === o.id,
      onSelect: () =>
        onChange({ key: o.id, dir: value?.key === o.id ? value.dir : (o.defaultDir ?? value?.dir ?? 'asc') }),
    })),
    { type: 'divider' },
    { type: 'heading', label: L.direction },
    {
      type: 'radio',
      id: 'sort-asc',
      label: L.asc,
      checked: value?.dir === 'asc',
      disabled: !value,
      onSelect: () => value && onChange({ key: value.key, dir: 'asc' }),
    },
    {
      type: 'radio',
      id: 'sort-desc',
      label: L.desc,
      checked: value?.dir === 'desc',
      disabled: !value,
      onSelect: () => value && onChange({ key: value.key, dir: 'desc' }),
    },
    value ? { type: 'divider' } : null,
    value ? { id: 'sort-none', label: L.none, onSelect: () => onChange(null) } : null,
  ];
  return (
    <Menu
      placement={placement}
      title={L.sort}
      aria-label={L.sort}
      className={className}
      chevron={false}
      label={
        <>
          <ArrowUpDown size={14} aria-hidden="true" />
          <span>{current ? `${L.sort}: ${current.label}` : L.sort}</span>
        </>
      }
      items={items}
    />
  );
}
