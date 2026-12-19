import type { ReactNode } from 'react';
import { SimpleTable } from '../../../table';
import { cx } from '../../../internal/cx';
import { fmt, fmtFull, rich, type ExecFormatOptions } from '../format';
import { execTableColumns } from '../size';
import { TONE_TEXT } from '../tone';
import type { Cell, Fmt, Tone } from '../types';
import { useBox } from '../useBox';
import { MAX_ROWS, type ExecDisplayProps } from './shared';

const isFmt = (c: Cell): c is Fmt => typeof c === 'object' && !Array.isArray(c) && 'unit' in c;

function cell(c: Cell, end: boolean, o: ExecFormatOptions): ReactNode {
  let text: string;
  let full: string | undefined;
  let tone: Tone | undefined;
  if (typeof c === 'string') text = c;
  else if (isFmt(c)) {
    text = fmt(c, o);
    full = fmtFull(c, o);
  } else {
    text = c.value ? fmt(c.value, o) : rich(c.text, o);
    full = c.value ? fmtFull(c.value, o) : undefined;
    tone = c.tone;
  }
  return (
    <span
      title={full ?? text}
      className={cx(
        'block',
        end ? 'text-right tabular-nums' : 'max-w-[15em] truncate',
        tone && tone !== 'neutral' && cx('font-semibold', TONE_TEXT[tone]),
      )}
    >
      {text}
    </span>
  );
}

/**
 * `table`: a small read-only table. Numbers align to the end in tabular figures; a toned cell is bold in its ink. When
 * the columns would not fit the card, the ones with the lowest priority (3, then 2) are left out, never clipped; the
 * table's accessible name says how many are hidden.
 */
export function TableDisplay({ view, title, locale, timeZone }: ExecDisplayProps<'table'>) {
  const o = { locale, timeZone };
  const [ref, box] = useBox<HTMLDivElement>();
  const keep = execTableColumns(view, box?.w ?? Infinity, o);
  const columns = keep.map((i) => view.columns[i]!);
  return (
    <div
      ref={ref}
      data-jk="exec-table"
      data-hidden-columns={view.columns.length - keep.length || undefined}
      className="jk-exec-table min-w-0"
    >
      <SimpleTable
        label={title}
        // the card body is the scroller (and the keyboard stop): the table adds no second one
        className="!overflow-visible !px-0 !pb-0"
        maxRows={MAX_ROWS}
        columns={columns.map((c) => (
          <span
            key={c.label}
            title={c.label}
            className={cx('block', c.align === 'end' ? 'text-right' : 'max-w-[15em] truncate')}
          >
            {c.label}
          </span>
        ))}
        rows={view.rows.map((r) => keep.map((i) => cell(r[i] ?? '', view.columns[i]?.align === 'end', o)))}
      />
    </div>
  );
}
