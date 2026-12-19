import { formatDate } from '../../../charts';
import { HeatStrip } from '../../data/HeatStrip';
import { rich } from '../format';
import type { ExecDisplayProps } from './shared';

/** `heat`: a strip or a small grid of cells coloured by value, with one supporting sentence. */
export function HeatDisplay({ view, title, locale, timeZone, labels }: ExecDisplayProps<'heat'>) {
  const o = { locale, timeZone };
  return (
    <div data-jk="exec-heat" className="flex min-w-0 flex-col gap-2.5">
      <HeatStrip
        label={title}
        cells={view.cells.map((c) => ({
          label: c.label ?? formatDate(c.at, 'day', o),
          value: c.value,
          tone: c.tone,
        }))}
        scale={view.scale}
        columns={view.columns}
        rowLabels={view.rows}
        colLabels={view.cols}
        showValues={view.scale === 'status'}
        unit={view.unit}
        currency={view.currency}
        locale={locale}
        labels={labels.heat}
      />
      {view.caption && (
        <p data-jk-part="caption" className="m-0 text-[12.5px] leading-snug text-[color:var(--mute)]">
          {rich(view.caption, o)}
        </p>
      )}
    </div>
  );
}
