import { KpiTile, Sparkline } from '../../../charts';
import { Progress } from '../../../primitives/Progress';
import { cx } from '../../../internal/cx';
import { DeltaChip } from '../../data/DeltaChip';
import { fmt, fmtFull, fmtValue, rich } from '../format';
import { TONE_PROGRESS, TONE_TEXT } from '../tone';
import { useBox } from '../useBox';
import type { ExecDisplayProps } from './shared';

/** `stat`: one headline number with its label, change, trend, target and one supporting sentence. */
export function StatDisplay({ view, locale, timeZone, labels }: ExecDisplayProps<'stat'>) {
  const o = { locale, timeZone };
  const shown = fmt(view.value, o);
  const tone = view.tone ?? 'neutral';
  const t = view.target;
  const scale = t ? Math.max(t.target, t.value, 0) * 1.06 || 1 : 1;
  const targetName = t?.label ?? labels.target;
  const [ref, box] = useBox<HTMLDivElement>();
  return (
    <div ref={ref} data-jk="exec-stat" className="jk-exec-stat flex min-w-0 flex-col gap-2.5">
      <KpiTile
        variant="plain"
        size="xl"
        label={view.label}
        value={view.value.value}
        display={
          // only a number that is off takes a colour: a headline at `warn` stays ink, and the pill and the change say it
          <span
            data-tone={tone}
            className={cx(tone === 'crit' ? TONE_TEXT.crit : 'text-ink')}
            title={fmtFull(view.value, o)}
          >
            {shown}
          </span>
        }
        locale={locale}
        delta={
          view.delta && view.delta.value !== null ? (
            <DeltaChip
              value={view.delta.value}
              unit={view.delta.unit}
              points={view.delta.points}
              currency={view.delta.currency}
              goodWhen={view.delta.goodWhen}
              label={view.delta.label}
              locale={locale}
            />
          ) : (
            false
          )
        }
      />
      {/* the trend spans the body, whatever its width; a card that also carries a target bar keeps to one shape */}
      {view.spark && view.spark.length > 1 && !t && (
        <div data-jk-part="spark" aria-hidden>
          <Sparkline values={view.spark} width={Math.max(40, box?.w ?? 200)} height={40} className="block" />
        </div>
      )}
      {t && (
        <div data-jk-part="target" className="flex flex-col gap-1.5">
          <Progress
            size="md"
            tone={TONE_PROGRESS[tone]}
            value={Math.max(0, t.value)}
            max={scale}
            marker={t.target}
            markerLabel={`${targetName} ${fmtValue(t.target, t.unit, t.currency, o, false)}`}
            label={view.label}
            valueText={labels.ofTarget(
              fmtValue(t.value, t.unit, t.currency, o),
              fmtValue(t.target, t.unit, t.currency, o),
              targetName,
            )}
          />
          <span className="text-[12px] text-[color:var(--mute)]">
            {labels.ofTarget(
              fmtValue(t.value, t.unit, t.currency, o),
              fmtValue(t.target, t.unit, t.currency, o),
              targetName,
            )}
          </span>
        </div>
      )}
      {view.note && (
        <p data-jk-part="note" className="m-0 text-[12.5px] leading-snug text-[color:var(--mute)]">
          {rich(view.note, o)}
        </p>
      )}
    </div>
  );
}
