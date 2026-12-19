// A tiny formula reader for table cells that start with "=": numbers, cell references (A1: column letter, 1-based data row),
// + - * / ^ and parentheses. Anything else gives `''`. Pure. A full engine lives in the table module; charts only need totals.

type Get = (col: number, row: number) => unknown;

const colIndex = (letters: string): number =>
  [...letters.toUpperCase()].reduce((n, ch) => n * 26 + (ch.charCodeAt(0) - 64), 0) - 1;

/** Evaluates `src` (with or without the leading "="). `get(col, row)` reads another cell (0-based). Returns `null` on any error. */
export function evalFormula(src: string, get: Get, depth = 0): number | null {
  if (depth > 20) return null;
  const s = src.replace(/^=/, '').trim();
  const tokens = s.match(/\s*(\d*\.?\d+|[A-Za-z]+\d+|[-+*/^()])/gy);
  if (!tokens || tokens.join('').length !== s.length) return null;
  let i = 0;
  const toks = tokens.map((t) => t.trim());
  const peek = (): string | undefined => toks[i];
  const num = (v: unknown): number | null => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v === 'string') {
      if (v.startsWith('=')) return evalFormula(v, get, depth + 1);
      const n = Number(v.replace(/,/g, ''));
      return v.trim() !== '' && Number.isFinite(n) ? n : null;
    }
    return null;
  };
  const atom = (): number | null => {
    const t = toks[i++];
    if (t === undefined) return null;
    if (t === '(') {
      const v = sum();
      if (toks[i++] !== ')') return null;
      return v;
    }
    if (t === '-') {
      const v = atom();
      return v === null ? null : -v;
    }
    if (t === '+') return atom();
    const ref = t.match(/^([A-Za-z]+)(\d+)$/);
    if (ref) return num(get(colIndex(ref[1] as string), Number(ref[2]) - 1));
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };
  const pow = (): number | null => {
    const a = atom();
    if (a === null) return null;
    if (peek() === '^') {
      i++;
      const b = pow();
      return b === null ? null : a ** b;
    }
    return a;
  };
  const prod = (): number | null => {
    let a = pow();
    while (a !== null && (peek() === '*' || peek() === '/')) {
      const op = toks[i++];
      const b = pow();
      if (b === null) return null;
      a = op === '*' ? a * b : b === 0 ? null : a / b;
    }
    return a;
  };
  const sum = (): number | null => {
    let a = prod();
    while (a !== null && (peek() === '+' || peek() === '-')) {
      const op = toks[i++];
      const b = prod();
      if (b === null) return null;
      a = op === '+' ? a + b : a - b;
    }
    return a;
  };
  const out = sum();
  return i === toks.length && out !== null && Number.isFinite(out) ? Math.round(out * 1e10) / 1e10 : null;
}
