import type { ReactNode } from 'react';
import { SimpleTable } from '../../../table';
import { cx } from '../../../internal/cx';
import { fmt, fmtFull, type ExecFormatOptions } from '../format';
import { TONE_TEXT } from '../tone';
import type { Cell, Fmt, Tone } from '../types';
import { MAX_ROWS, type ExecDisplayProps } from './shared';

const isFmt = (c: Cell): c is Fmt => typeof c === 'object' && 'unit' in c;

function cell(c: Cell, end: boolean, o: ExecFormatOptions): ReactNode {
  let text: string;
  let full: string | undefined;
  let tone: Tone | undefined;
  if (typeof c === 'string') text = c;
  else if (isFmt(c)) {
    text = fmt(c, o);
    full = fmtFull(c, o);
  } else {
    text = c.value ? fmt(c.value, o) : (c.text ?? '');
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

/** `table`: a small read-only table. Numbers align to the end in tabular figures; a toned cell is bold in its ink. */
export function TableDisplay({ view, title, locale, timeZone }: ExecDisplayProps<'table'>) {
  const o = { locale, timeZone };
  return (
    <div data-jk="exec-table" className="jk-exec-table min-w-0">
      <SimpleTable
        label={title}
        // the card body is the scroller (and the keyboard stop): the table adds no second one
        className="!overflow-visible !px-0 !pb-0"
        maxRows={MAX_ROWS}
        columns={view.columns.map((c) => (
          <span
            key={c.label}
            title={c.label}
            className={cx('block', c.align === 'end' ? 'text-right' : 'max-w-[15em] truncate')}
          >
            {c.label}
          </span>
        ))}
        rows={view.rows.map((r) => r.map((c, i) => cell(c, view.columns[i]?.align === 'end', o)))}
      />
    </div>
  );
}
