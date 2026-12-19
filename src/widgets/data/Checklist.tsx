import { cx } from '../../internal/cx';
import { widgetStateBody, type WidgetStateProps } from './widgetState';

/** A checklist row. */
export interface ChecklistItem {
  id: string;
  label: string;
  done?: boolean;
}

export interface ChecklistLabels {
  /** Default "Drag stickies into Now, or tell me what matters this week." */
  empty?: string;
  /** Accessible name of the list. Default "Checklist". */
  list?: string;
}

export interface ChecklistProps extends WidgetStateProps {
  /** Rows, in order. */
  items: ChecklistItem[];
  /** Makes rows toggleable checkboxes; called with the row id and its new done state. Read-only without it. */
  onToggle?: (id: string, done: boolean) => void;
  /** Copy. */
  labels?: ChecklistLabels;
}

/** Checklist (renderers/index.jsx:118-131). Read-only as in jody-app, interactive when `onToggle` is passed. */
export function Checklist({ items, onToggle, labels, ...st }: ChecklistProps) {
  const empty = widgetStateBody(
    st,
    !items.length,
    labels?.empty ?? 'Drag stickies into Now, or tell me what matters this week.',
    'checklist',
  );
  if (empty) return empty;
  return (
    <ul
      data-jk="widget-checklist"
      data-state="ready"
      data-interactive={onToggle ? '' : undefined}
      aria-label={labels?.list ?? 'Checklist'}
      className={cx('m-0 list-none space-y-1.5 px-4 pb-3 pt-1 text-[13px]', st.className)}
    >
      {items.map((i) => {
        const look = cx('flex items-center gap-2', i.done ? 'text-[color:var(--mute)] line-through' : 'text-ink');
        const box = (
          <span aria-hidden className="jk-check-box" data-done={i.done ? '' : undefined}>
            {i.done ? '✓' : ''}
          </span>
        );
        return (
          <li key={i.id} data-jk-part="row" data-done={i.done ? '' : undefined} className={onToggle ? undefined : look}>
            {onToggle ? (
              <button
                type="button"
                role="checkbox"
                aria-checked={!!i.done}
                data-jk-interactive=""
                onClick={() => onToggle(i.id, !i.done)}
                className={cx(look, 'focus-ring w-full rounded-[4px] text-left')}
              >
                {box}
                <span className="truncate">{i.label}</span>
              </button>
            ) : (
              <>
                {box}
                <span className="truncate">{i.label}</span>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
