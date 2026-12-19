import { forwardRef, useEffect, useRef, useState, type HTMLAttributes } from 'react';
import type { ItemApi } from '../../board/core/types';
import { IconJodyMark } from '../../icons/board';
import { cx } from '../../internal/cx';
import { StickerGlyph } from './StickerGlyph';
import type { StickerItem } from './types';
import { useClock } from '../../internal/clock';

/** Where the note bubble sits beside the sticker (Sticker.jsx sidePos). */
const SIDE = {
  right: { left: 38, top: -2 },
  left: { right: 38, top: -2 },
  bottom: { top: 134, left: -96 },
} as const;

export interface StickerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The sticker item. The board places it at its parent's x, y plus `data.dx`, `data.dy`. */
  item: StickerItem;
  /** Its ItemApi; double-click removes it. */
  api: ItemApi<StickerItem>;
  /** Answer to an open question (the app sends it to Jody). Without it the option buttons only show. */
  onAnswer?(option: string, item: StickerItem): void;
  /** Heading of the question card. */
  askLabel?: string;
  /** Tooltip on the sticker. */
  removeHint?: string;
}

/**
 * A round reaction sticker pinned to a card (port of items/Sticker.jsx): the glyph, a note bubble (always, on hover,
 * or for a while), an open question card with options, and double-click to remove (290 ms fade).
 */
export const Sticker = forwardRef<HTMLDivElement, StickerProps>(function Sticker(
  { item, api, onAnswer, askLabel = 'Jody asks', removeHint = 'Double-click to remove', className, ...rest },
  ref,
) {
  const d = item.data;
  const [hover, setHover] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const hideT = useRef<ReturnType<typeof setTimeout>>();
  const [, tick] = useState(0);
  const clock = useClock();
  // notes can show for a few seconds, then tuck away to hover-only
  useEffect(() => {
    if (!d.noteUntil) return;
    const left = d.noteUntil - clock();
    if (left <= 0) return;
    const t = setTimeout(() => tick((n) => n + 1), left + 30);
    return () => clearTimeout(t);
  }, [d.noteUntil, clock]);
  useEffect(() => () => clearTimeout(hideT.current), []);
  const fresh = !!item.born && clock() - item.born < 1500;
  const q = d.question && !d.question.answered ? d.question : null;
  const showNote = !!d.note && (d.noteMode === 'always' || hover || (!!d.noteUntil && clock() < d.noteUntil));
  const side = SIDE[d.noteSide || 'right'];
  return (
    <div
      ref={ref}
      data-jk="sticker"
      className={cx('relative', leaving && 'anim-fade-out pointer-events-none', className)}
      style={{ zIndex: hover ? 40 : undefined }}
      onPointerEnter={() => {
        clearTimeout(hideT.current);
        setHover(true);
      }}
      onPointerLeave={() => {
        clearTimeout(hideT.current);
        hideT.current = setTimeout(() => setHover(false), 320);
      }}
      {...rest}
    >
      <div
        className={cx('relative cursor-grab', fresh && 'anim-sticker', q && d.pulse && 'jk-q-attn')}
        style={{ ['--rot' as string]: `${item.rot || 0}deg`, transform: `rotate(${item.rot || 0}deg)` }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          setLeaving(true);
          setTimeout(() => api.remove(), 290);
        }}
        title={q ? undefined : removeHint}
      >
        <span className={cx('block rounded-full', q && d.pulse && 'anim-pulse-warn')}>
          <StickerGlyph kind={d.kind} />
        </span>
      </div>

      {q && hover && (
        <div
          data-jk-part="question"
          className="anim-fade-up absolute w-[290px] rounded-2xl border border-line bg-paper p-3.5 shadow-pop"
          style={{ ...side, top: -8 }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-jody-ink">
            <IconJodyMark size={12} className="text-jody" /> {askLabel}
          </div>
          <p className="m-0 text-[13.5px] leading-[1.45] text-ink">{q.text}</p>
          <div className="mt-3 flex gap-2">
            {q.options.map((o, i) => (
              <button
                key={o}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAnswer?.(o, item);
                }}
                className={
                  i === 0
                    ? 'focus-ring h-8 flex-1 rounded-lg bg-jody text-[13px] font-semibold text-white transition hover:bg-jody-ink'
                    : 'focus-ring h-8 flex-1 rounded-lg border border-line bg-paper text-[13px] font-medium text-ink-2 transition hover:bg-paper-3'
                }
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      )}

      {!q && showNote && (
        <div
          data-jk-part="note"
          className={cx(
            'pointer-events-none absolute w-max max-w-[210px] rounded-xl border border-jody/15 bg-paper/95 px-2.5 py-1.5 shadow-card',
            (d.noteMode === 'hover' || fresh) && 'anim-fade-up',
          )}
          style={side}
        >
          <span className="text-[12.5px] font-medium leading-snug text-jody-ink">{d.note}</span>
        </div>
      )}
    </div>
  );
});
