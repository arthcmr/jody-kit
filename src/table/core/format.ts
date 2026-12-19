// How a computed cell reads on screen, per column type (Grid.jsx `fmt`, extended with currency and percent). Pure.

import { isFormulaError, type Computed } from './formula';
import { readNumber, type ColumnKind } from './model';

/** Locale and currency for number formatting. */
export interface FormatOptions {
  /** BCP 47 locale. Default: the browser's. */
  locale?: string;
  /** ISO currency code for currency columns. Default "USD". */
  currency?: string;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A computed value as display text. Errors show their code; booleans TRUE or FALSE; numbers by locale (up to 10
 * decimals); currency with the currency symbol and two decimals; percent as "12.5%"; ISO dates as "Mar 4, 2026".
 * Text that does not read as a number in a numeric column shows as typed.
 */
export function formatCell(v: Computed | undefined, kind: ColumnKind, opts: FormatOptions = {}): string {
  if (isFormulaError(v)) return v.error;
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (v === undefined || v === null || v === '') return '';
  const { locale, currency = 'USD' } = opts;
  if (kind === 'number' || kind === 'currency' || kind === 'percent') {
    const n = typeof v === 'number' ? v : readNumber(v, kind);
    if (n === null) return String(v);
    if (kind === 'currency')
      return n.toLocaleString(locale, {
        style: 'currency',
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    if (kind === 'percent')
      return `${(Math.round(n * 100 * 1e8) / 1e8).toLocaleString(locale, { maximumFractionDigits: 2 })}%`;
    return n.toLocaleString(locale, { maximumFractionDigits: 10 });
  }
  if (kind === 'date' && ISO.test(String(v)))
    return new Date(`${String(v)}T12:00:00`).toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  return String(v);
}
