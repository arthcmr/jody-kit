import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../internal/cx';

export interface VoiceCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Length shown in the header, for example "0:42". */
  duration: string;
  /** What was said. Shown in curly quotes. */
  text?: string;
  /** Seed of the decorative waveform. Defaults to 7. */
  seed?: number;
  /** Slot under the transcript. */
  footer?: ReactNode;
}

/** Heights of the 34 decorative bars of the voice card. */
export function waveHeights(seed = 7, count = 34): number[] {
  return Array.from({ length: count }, (_, i) => 5 + (((i + 1) * (seed + 13)) % 22));
}

/** The legacy voice note card (tasks/Cards.jsx VoiceCard): "Voice note · 0:42", a fixed waveform, the transcript. */
export const VoiceCard = forwardRef<HTMLDivElement, VoiceCardProps>(function VoiceCard(
  { duration, text, seed = 7, footer, className, ...rest },
  ref,
) {
  return (
    <div ref={ref} data-jk="voice-card" className={cx('jk-task', className)} {...rest}>
      <div className="mb-1.5 text-[12px] font-semibold text-[color:var(--mute)]">Voice note · {duration}</div>
      <div className="jk-wave my-1 mb-2 h-7" aria-hidden>
        {waveHeights(seed).map((h, i) => (
          <i key={i} style={{ height: h }} />
        ))}
      </div>
      {text != null && <p className="m-0 text-[14px]">“{text}”</p>}
      {footer}
    </div>
  );
});
