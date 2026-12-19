import { cx } from '../../internal/cx';
import { domainOf } from './format';
import { SafeText } from './parts';
import { widgetStateBody, type WidgetStateProps } from './widgetState';

export interface BriefLabels {
  /** Default "Your brief shows up here." */
  empty?: string;
  /** Answer button on the ask. Default "Yes". */
  yes?: string;
}

export interface BriefProps extends WidgetStateProps {
  /** First line, bold (model text). */
  headline?: string;
  /** Points, each on its own card (up to 5 show). */
  bullets?: string[];
  /** Longer text, shown when there are no bullets. */
  body?: string;
  /** A question Jody asks, with its answer button. */
  ask?: string | null;
  /** A source link, shown as its domain. */
  link?: string | null;
  /** Called with a URL (the source link and links inside the text). */
  onOpen?: (url: string) => void;
  /** Called with the ask when its button is pressed. */
  onAsk?: (text: string) => void;
  /** Copy. */
  labels?: BriefLabels;
}

const CARD = 'jk-brief-card rounded-[14px] border border-[color:var(--pline)] bg-[color:var(--panel)] px-3.5 py-3';

/** The brief widget (renderers/index.jsx:91-116): headline, point cards, link, and the ask with its answer. */
export function Brief({ headline, bullets = [], body, ask, link, onOpen, onAsk, labels, ...st }: BriefProps) {
  const empty = widgetStateBody(
    st,
    !headline && !bullets.length && !body,
    labels?.empty ?? 'Your brief shows up here.',
    'brief',
  );
  if (empty) return empty;
  return (
    <div
      data-jk="widget-brief"
      data-state="ready"
      className={cx('space-y-2.5 px-4 pb-4 pt-3 text-[13.5px] leading-relaxed text-ink', st.className)}
    >
      {headline && (
        <p className="m-0 pb-0.5 text-[15px] font-semibold leading-snug">
          <SafeText text={headline} onOpenLink={onOpen} />
        </p>
      )}
      {bullets.length > 0 && (
        <ul className="m-0 list-none space-y-2 p-0 text-ink-2">
          {bullets.slice(0, 5).map((b, i) => (
            <li key={i} className={CARD}>
              <SafeText text={b} onOpenLink={onOpen} />
            </li>
          ))}
        </ul>
      )}
      {!bullets.length && body && (
        <div className={CARD}>
          <SafeText text={body} block onOpenLink={onOpen} />
        </div>
      )}
      {link && (
        <button
          type="button"
          data-jk-interactive=""
          onClick={() => onOpen?.(link)}
          className="focus-ring block text-[12px] text-jody hover:underline"
        >
          {domainOf(link)}
        </button>
      )}
      {ask && (
        <div className={cx(CARD, 'flex items-center justify-between gap-3')}>
          <span className="text-ink">
            <SafeText text={ask} onOpenLink={onOpen} />
          </span>
          {onAsk && (
            <button
              type="button"
              data-jk-interactive=""
              onClick={() => onAsk(ask)}
              className="focus-ring shrink-0 rounded-[9px] bg-jody px-3 py-1 text-[13px] font-medium text-white"
            >
              {labels?.yes ?? 'Yes'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
