import { cx } from '../internal/cx';
import { useStableId } from '../internal/id';
import { DEFAULT_LABELS, type ChartLabels } from './labels';
import { Pattern, patternIndex, seriesColor } from './palette';

export interface LegendItem {
  id: string;
  label: string;
  /** Position in the series list: picks the colour and the pattern. */
  index: number;
  /** Colour override. */
  color?: string;
  /** Right-aligned detail, for example "42% . 1,204". */
  detail?: string;
  /** Series is switched off. */
  hidden?: boolean;
}

export interface LegendProps {
  items: LegendItem[];
  /** Called with the item id when its button is pressed. Without it the legend is a static list. */
  onToggle?: (id: string) => void;
  /** Draw swatches with patterns. */
  patterns?: boolean;
  labels?: Partial<ChartLabels>;
  /** Accessible name of the list. */
  label?: string;
  className?: string;
}

/** Legend with a toggle per series (`aria-pressed`). Swatches carry the series pattern when `patterns` is on. */
export function Legend({ items, onToggle, patterns = false, labels, label, className }: LegendProps) {
  const l = { ...DEFAULT_LABELS, ...labels };
  const pid = useStableId(undefined, 'jk-lg');
  const colors = items.map((it) => seriesColor(it.index, it.color));
  return (
    <ul data-jk="chart-legend" aria-label={label ?? l.series} className={cx('jk-chart-legend', className)}>
      {items.map((it, i) => {
        const kind = patternIndex(it.index);
        const sid = `${pid}-${i}`;
        const swatch = (
          <svg
            aria-hidden="true"
            width="12"
            height="12"
            viewBox="0 0 12 12"
            data-jk-part="swatch"
            className="flex-none"
          >
            {patterns && kind !== 0 && (
              <defs>
                <Pattern id={sid} color={colors[i] as string} kind={kind} />
              </defs>
            )}
            <rect
              width="12"
              height="12"
              rx="3"
              fill={patterns && kind !== 0 ? `url(#${sid})` : (colors[i] as string)}
            />
          </svg>
        );
        const text = (
          <>
            {swatch}
            <span>{it.label}</span>
            {it.detail && <span data-jk-part="value">{it.detail}</span>}
          </>
        );
        return (
          <li key={it.id}>
            {onToggle ? (
              <button
                type="button"
                aria-pressed={!it.hidden}
                aria-label={undefined}
                title={l.toggleSeries(it.label, !!it.hidden)}
                onClick={() => onToggle(it.id)}
              >
                {text}
              </button>
            ) : (
              <span className="inline-flex min-h-[24px] items-center gap-1.5 px-1.5">{text}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
