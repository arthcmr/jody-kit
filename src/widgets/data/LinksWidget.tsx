import { cx } from '../../internal/cx';
import { domainOf } from './format';
import { WidgetRow } from './parts';
import { widgetStateBody, type WidgetStateProps } from './widgetState';

/** A link row. */
export interface LinksWidgetLink {
  url: string;
  title?: string;
  /** Stable key; defaults to the URL. */
  id?: string;
}

export interface LinksWidgetLabels {
  /** Default "No links yet." */
  empty?: string;
}

export interface LinksWidgetProps extends WidgetStateProps {
  /** Links, in order. */
  links: LinksWidgetLink[];
  /** Called with a link when its row is pressed. */
  onOpen?: (url: string, link: LinksWidgetLink) => void;
  /** Copy. */
  labels?: LinksWidgetLabels;
}

/** Links as title and domain rows (renderers/index.jsx:145-149). Not the board's Links section. */
export function LinksWidget({ links, onOpen, labels, ...st }: LinksWidgetProps) {
  const empty = widgetStateBody(st, !links.length, labels?.empty ?? 'No links yet.', 'links');
  if (empty) return empty;
  return (
    <ul
      data-jk="widget-links"
      data-state="ready"
      className={cx('m-0 list-none divide-y divide-[color:var(--pline)] p-0', st.className)}
    >
      {links.map((l, i) => (
        <WidgetRow
          key={l.id ?? `${l.url}-${i}`}
          title={l.title || domainOf(l.url)}
          meta={domainOf(l.url)}
          onClick={onOpen ? () => onOpen(l.url, l) : undefined}
        />
      ))}
    </ul>
  );
}
