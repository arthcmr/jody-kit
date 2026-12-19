import { cx } from '../../internal/cx';
import { WidgetRow } from './parts';
import { widgetStateBody, type WidgetStateProps } from './widgetState';

/** A list row. */
export interface ListWidgetItem {
  id: string;
  title: string;
  meta?: string;
  /** Makes the row open this URL. */
  url?: string;
}

export interface ListWidgetLabels {
  /** Default "Nothing here right now." */
  empty?: string;
}

export interface ListWidgetProps extends WidgetStateProps {
  /** Rows, in order. */
  items: ListWidgetItem[];
  /** Called with a row that has a URL. */
  onOpen?: (url: string, item: ListWidgetItem) => void;
  /** Copy. */
  labels?: ListWidgetLabels;
}

/** Title and meta rows divided by hairlines (renderers/index.jsx:133-137). */
export function ListWidget({ items, onOpen, labels, ...st }: ListWidgetProps) {
  const empty = widgetStateBody(st, !items.length, labels?.empty ?? 'Nothing here right now.', 'list');
  if (empty) return empty;
  return (
    <ul
      data-jk="widget-list"
      data-state="ready"
      className={cx('m-0 list-none divide-y divide-[color:var(--pline)] p-0', st.className)}
    >
      {items.map((i) => (
        <WidgetRow
          key={i.id}
          title={i.title}
          meta={i.meta}
          onClick={i.url && onOpen ? () => onOpen(i.url as string, i) : undefined}
        />
      ))}
    </ul>
  );
}
