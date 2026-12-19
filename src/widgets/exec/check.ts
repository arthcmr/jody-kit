// Structural checks for views and specs. Pure, no test runner: tests, stories and a host's own validation call them and
// read the list of problems (empty means valid). They are how "treatments differ in kind" and "a treatment returns the
// kind it declares" are enforced for every card.
import type { CardFrameAttention } from '../data/cardFrameContext';
import {
  EXEC_VIEW_KINDS,
  PERSONA_IDS,
  SOURCE_CATEGORIES,
  type AnyExecCardSpec,
  type Cell,
  type ExecView,
  type Fmt,
  type Rich,
  type TreatmentId,
} from './types';

const TONES = ['good', 'warn', 'crit', 'neutral'];
const SEGMENT_TONES = [...TONES, 'accent', 'muted'];
const STATUSES = ['open', 'kept', 'at-risk', 'late'];
const LEVELS: CardFrameAttention[] = ['calm', 'watch', 'act'];
const UNITS = ['count', 'money', 'percent', 'hours', 'minutes', 'days', 'months', 'ratio', 'date', 'monthYear'];

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const numOrNull = (v: unknown): boolean => v === null || (typeof v === 'number' && Number.isFinite(v));
const num = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v);
const text = (v: unknown): boolean => typeof v === 'string' && v.trim().length > 0;

function checkFmt(f: unknown, at: string, out: string[]): void {
  if (!isObj(f)) return void out.push(`${at}: not a value`);
  if (!numOrNull(f.value)) out.push(`${at}.value: not a finite number or null`);
  if (!UNITS.includes(f.unit as string)) out.push(`${at}.unit: unknown unit ${String(f.unit)}`);
}
function checkRich(r: unknown, at: string, out: string[]): void {
  if (r === undefined || typeof r === 'string') return;
  if (!Array.isArray(r)) return void out.push(`${at}: not text`);
  r.forEach((p, i) => {
    if (typeof p !== 'string') checkFmt(p, `${at}[${i}]`, out);
  });
}
const checkTone = (t: unknown, at: string, out: string[], set = TONES): void => {
  if (t !== undefined && !set.includes(t as string)) out.push(`${at}: unknown tone ${String(t)}`);
};
function checkWho(w: unknown, at: string, out: string[]): void {
  if (!isObj(w) || !text(w.id) || !text(w.name)) out.push(`${at}: a person needs an id and a name`);
}
function ids(rows: ReadonlyArray<{ id?: unknown }>, at: string, out: string[]): void {
  const seen = new Set<unknown>();
  rows.forEach((r, i) => {
    if (!text(r.id)) out.push(`${at}[${i}].id: missing`);
    else if (seen.has(r.id)) out.push(`${at}[${i}].id: "${String(r.id)}" repeats`);
    seen.add(r.id);
  });
}
function checkCell(c: Cell, at: string, out: string[]): void {
  if (typeof c === 'string') return;
  if (!isObj(c)) return void out.push(`${at}: not a cell`);
  if ('unit' in c) return checkFmt(c, at, out);
  const cell = c as { text?: Rich; value?: Fmt; tone?: unknown };
  if (cell.value !== undefined) checkFmt(cell.value, `${at}.value`, out);
  if (cell.value === undefined && typeof cell.text !== 'string' && !Array.isArray(cell.text))
    out.push(`${at}: a cell needs text or a value`);
  if (cell.text !== undefined) checkRich(cell.text, `${at}.text`, out);
  checkTone(cell.tone, `${at}.tone`, out);
}

/** True for what JSON keeps as it is: text, finite numbers, booleans, null, and lists and plain objects of those. */
function isPlain(v: unknown, above = new Set<unknown>()): boolean {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  // `above` holds the objects this one sits inside: meeting one again is a cycle (the same object twice side by side is fine)
  if (typeof v !== 'object' || above.has(v)) return false;
  const proto = Object.getPrototypeOf(v);
  if (!Array.isArray(v) && proto !== Object.prototype && proto !== null) return false;
  above.add(v);
  // an own property set to undefined is simply left out by JSON, as if it were never there
  const ok = Object.values(v as object).every((x) => (x === undefined && !Array.isArray(v)) || isPlain(x, above));
  above.delete(v);
  return ok;
}

/** Problems of a view, as readable lines. Empty when the view is valid. */
export function checkView(view: ExecView, at = 'view', depth = 0): string[] {
  const out: string[] = [];
  if (!isObj(view) || !EXEC_VIEW_KINDS.includes(view.kind)) return [`${at}: unknown kind ${String(view?.kind)}`];
  const arr = (v: unknown, name: string): v is unknown[] => {
    if (Array.isArray(v)) return true;
    out.push(`${at}.${name}: not a list`);
    return false;
  };
  switch (view.kind) {
    case 'stat':
      checkFmt(view.value, `${at}.value`, out);
      if (!text(view.label)) out.push(`${at}.label: missing`);
      checkTone(view.tone, `${at}.tone`, out);
      checkRich(view.note, `${at}.note`, out);
      if (view.delta && !numOrNull(view.delta.value)) out.push(`${at}.delta.value: not a finite number or null`);
      if (view.spark && !view.spark.every(num)) out.push(`${at}.spark: holds a value that is not a finite number`);
      if (view.target && !(num(view.target.value) && num(view.target.target)))
        out.push(`${at}.target: value and target must be finite numbers`);
      break;
    case 'target':
      if (arr(view.segments, 'segments'))
        view.segments.forEach((s, i) => {
          if (!text(s.label)) out.push(`${at}.segments[${i}].label: missing`);
          if (!num(s.value)) out.push(`${at}.segments[${i}].value: not a finite number`);
          checkTone(s.tone, `${at}.segments[${i}].tone`, out, SEGMENT_TONES);
        });
      if (!num(view.target) || view.target < 0) out.push(`${at}.target: must be a finite number, zero or more`);
      checkRich(view.caption, `${at}.caption`, out);
      break;
    case 'ranked':
      if (arr(view.rows, 'rows')) {
        ids(view.rows, `${at}.rows`, out);
        view.rows.forEach((r, i) => {
          if (!text(r.label)) out.push(`${at}.rows[${i}].label: missing`);
          checkFmt(r.value, `${at}.rows[${i}].value`, out);
          checkTone(r.tone, `${at}.rows[${i}].tone`, out);
          checkRich(r.sub, `${at}.rows[${i}].sub`, out);
          for (const k of ['share', 'mark'] as const) {
            const v = r[k];
            if (v !== undefined && !(num(v) && v >= 0 && v <= 1)) out.push(`${at}.rows[${i}].${k}: must be 0 to 1`);
          }
          if (r.who) checkWho(r.who, `${at}.rows[${i}].who`, out);
        });
      }
      if (view.total) checkFmt(view.total, `${at}.total`, out);
      checkRich(view.summary, `${at}.summary`, out);
      break;
    case 'promises':
      if (arr(view.rows, 'rows')) {
        ids(view.rows, `${at}.rows`, out);
        view.rows.forEach((r, i) => {
          if (!text(r.text)) out.push(`${at}.rows[${i}].text: missing`);
          checkWho(r.owner, `${at}.rows[${i}].owner`, out);
          if (!numOrNull(r.due)) out.push(`${at}.rows[${i}].due: not a time or null`);
          if (!STATUSES.includes(r.status)) out.push(`${at}.rows[${i}].status: unknown status ${String(r.status)}`);
          if (r.stake) checkFmt(r.stake, `${at}.rows[${i}].stake`, out);
          checkRich(r.stakeLabel, `${at}.rows[${i}].stakeLabel`, out);
        });
      }
      checkRich(view.summary, `${at}.summary`, out);
      break;
    case 'people':
      if (arr(view.rows, 'rows'))
        view.rows.forEach((r, i) => {
          checkWho(r.who, `${at}.rows[${i}].who`, out);
          if (!Array.isArray(r.chips)) out.push(`${at}.rows[${i}].chips: not a list`);
          else
            r.chips.forEach((c, j) => {
              checkTone(c.tone, `${at}.rows[${i}].chips[${j}].tone`, out);
              checkRich(c.label, `${at}.rows[${i}].chips[${j}].label`, out);
            });
          checkRich(r.note, `${at}.rows[${i}].note`, out);
          checkTone(r.tone, `${at}.rows[${i}].tone`, out);
          if (r.value) checkFmt(r.value, `${at}.rows[${i}].value`, out);
        });
      checkRich(view.summary, `${at}.summary`, out);
      break;
    case 'timeline':
      if (!num(view.start) || !num(view.end) || view.end <= view.start)
        out.push(`${at}: start and end must be times, end after start`);
      if (arr(view.lanes, 'lanes')) {
        ids(view.lanes, `${at}.lanes`, out);
        view.lanes.forEach((l, i) => {
          if (!text(l.label)) out.push(`${at}.lanes[${i}].label: missing`);
          checkRich(l.sub, `${at}.lanes[${i}].sub`, out);
          (l.bars ?? []).forEach((b, j) => {
            if (!num(b.start) || !num(b.end) || b.end < b.start)
              out.push(`${at}.lanes[${i}].bars[${j}]: start and end must be times, end not before start`);
            checkTone(b.tone, `${at}.lanes[${i}].bars[${j}].tone`, out);
          });
        });
      }
      break;
    case 'funnel':
      if (arr(view.stages, 'stages'))
        view.stages.forEach((s, i) => {
          if (!text(s.label)) out.push(`${at}.stages[${i}].label: missing`);
          if (!num(s.value) || s.value < 0) out.push(`${at}.stages[${i}].value: must be zero or more`);
          if (s.goodWhen !== undefined && !['up', 'down', 'none'].includes(s.goodWhen))
            out.push(`${at}.stages[${i}].goodWhen: up, down or none`);
        });
      break;
    case 'stacked':
      if (arr(view.legend, 'legend') && arr(view.bars, 'bars'))
        view.bars.forEach((b, i) => {
          if (!text(b.label)) out.push(`${at}.bars[${i}].label: missing`);
          if (!Array.isArray(b.values) || b.values.length !== view.legend.length)
            out.push(`${at}.bars[${i}].values: needs one value per legend entry (${view.legend.length})`);
          else if (!b.values.every(num)) out.push(`${at}.bars[${i}].values: holds a value that is not a finite number`);
        });
      break;
    case 'heat':
      if (view.scale !== 'sequential' && view.scale !== 'status') out.push(`${at}.scale: unknown scale`);
      checkRich(view.caption, `${at}.caption`, out);
      if (arr(view.cells, 'cells')) {
        view.cells.forEach((c, i) => {
          if (!text(c.label) && !num(c.at)) out.push(`${at}.cells[${i}]: needs a label or a day`);
          if (!numOrNull(c.value)) out.push(`${at}.cells[${i}].value: not a finite number or null`);
          checkTone(c.tone, `${at}.cells[${i}].tone`, out);
          checkRich(c.text, `${at}.cells[${i}].text`, out);
        });
        if (
          view.domain !== undefined &&
          !(num(view.domain[0]) && num(view.domain[1]) && view.domain[1] >= view.domain[0])
        )
          out.push(`${at}.domain: two finite numbers, low then high`);
        const cols = view.columns ?? view.cols?.length;
        if (cols !== undefined && (!Number.isInteger(cols) || cols < 1)) out.push(`${at}.columns: must be 1 or more`);
        if (view.cols && view.columns !== undefined && view.cols.length !== view.columns)
          out.push(`${at}.cols: needs one name per column (${view.columns})`);
        if (view.rows && cols && view.rows.length * cols !== view.cells.length)
          out.push(`${at}.rows: ${view.rows.length} rows of ${cols} do not hold ${view.cells.length} cells`);
      }
      break;
    case 'series':
      if (view.yDomain !== undefined && view.yDomain !== 'zero' && view.yDomain !== 'fit')
        out.push(`${at}.yDomain: "zero" or "fit"`);
      if (arr(view.x, 'x') && arr(view.series, 'series'))
        [...view.series, ...(view.plan ? [view.plan] : [])].forEach((s, i) => {
          if (!text(s.label)) out.push(`${at}.series[${i}].label: missing`);
          if (!Array.isArray(s.values) || s.values.length !== view.x.length)
            out.push(`${at}.series[${i}].values: needs one value per x position (${view.x.length})`);
          else if (!s.values.every(numOrNull)) out.push(`${at}.series[${i}].values: holds a value that is not finite`);
        });
      break;
    case 'table':
      if (Array.isArray(view.columns))
        view.columns.forEach((c, i) => {
          if (c.priority !== undefined && ![1, 2, 3].includes(c.priority))
            out.push(`${at}.columns[${i}].priority: 1, 2 or 3`);
        });
      if (arr(view.columns, 'columns') && arr(view.rows, 'rows'))
        view.rows.forEach((r, i) => {
          if (!Array.isArray(r) || r.length !== view.columns.length)
            out.push(`${at}.rows[${i}]: needs one cell per column (${view.columns.length})`);
          else r.forEach((c, j) => checkCell(c, `${at}.rows[${i}][${j}]`, out));
        });
      break;
    case 'thumbs':
      if (view.layout !== undefined && view.layout !== 'grid' && view.layout !== 'hero')
        out.push(`${at}.layout: grid or hero`);
      if (arr(view.items, 'items')) {
        ids(view.items, `${at}.items`, out);
        view.items.forEach((t, i) => {
          if (!text(t.title)) out.push(`${at}.items[${i}].title: missing`);
          checkRich(t.meta, `${at}.items[${i}].meta`, out);
          if (t.badge !== undefined) {
            if (!isObj(t.badge)) out.push(`${at}.items[${i}].badge: { label, tone }`);
            else {
              checkRich(t.badge.label, `${at}.items[${i}].badge.label`, out);
              checkTone(t.badge.tone, `${at}.items[${i}].badge.tone`, out);
            }
          }
        });
      }
      break;
    case 'agenda':
      if (arr(view.blocks, 'blocks')) {
        ids(view.blocks, `${at}.blocks`, out);
        view.blocks.forEach((b, i) => {
          if (b.at === undefined && !text(b.label)) out.push(`${at}.blocks[${i}]: needs a time or a label`);
          if (!Array.isArray(b.items)) out.push(`${at}.blocks[${i}].items: not a list`);
          else {
            ids(b.items, `${at}.blocks[${i}].items`, out);
            b.items.forEach((it, j) => {
              if (!text(it.title)) out.push(`${at}.blocks[${i}].items[${j}].title: missing`);
              if (it.value) checkFmt(it.value, `${at}.blocks[${i}].items[${j}].value`, out);
              checkRich(it.sub, `${at}.blocks[${i}].items[${j}].sub`, out);
            });
          }
        });
      }
      break;
    case 'split':
      if (depth > 0) out.push(`${at}: a split cannot hold a split`);
      if (arr(view.parts, 'parts')) {
        if (view.parts.length < 1 || view.parts.length > 2) out.push(`${at}.parts: one or two views`);
        view.parts.forEach((p, i) => out.push(...checkView(p as ExecView, `${at}.parts[${i}]`, depth + 1)));
      }
      break;
  }
  // a view is data: it must survive a round trip through JSON unchanged
  if (depth === 0 && out.length === 0 && !isPlain(view)) out.push(`${at}: not serialisable`);
  return out;
}

/** True when a view has nothing to draw (no rows, no cells, a missing number). A card with such a view is empty. */
export function isEmptyView(view: ExecView): boolean {
  switch (view.kind) {
    case 'stat':
      return view.value.value === null && !view.note;
    case 'target':
      return view.segments.length === 0;
    case 'promises':
      return view.rows.length === 0 && !view.summary;
    case 'ranked':
    case 'people':
      return view.rows.length === 0 && !view.summary;
    case 'timeline':
      return view.lanes.length === 0;
    case 'funnel':
      return view.stages.length === 0;
    case 'stacked':
      return view.bars.length === 0;
    case 'heat':
      return view.cells.length === 0;
    case 'series':
      return view.x.length === 0 || view.series.length === 0;
    case 'table':
      return view.rows.length === 0;
    case 'thumbs':
      return view.items.length === 0;
    case 'agenda':
      return view.blocks.length === 0 || view.blocks.every((b) => b.items.length === 0);
    case 'split':
      return view.parts.every(isEmptyView);
  }
}

const sentence = (s: string): boolean => /^[A-Z0-9“"(]/.test(s) && !s.includes('!') && !/[—–]/.test(s);
const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/**
 * Problems of a card spec. Without `data` it checks what can be read off the spec (ids, copy, four takes, two
 * different kinds per take). With `data` it also runs the attention rule and all eight treatments and checks that each
 * returns a valid view of the kind it declares.
 */
export function checkSpec(spec: AnyExecCardSpec, data?: unknown): string[] {
  const out: string[] = [];
  const at = spec?.id ?? 'spec';
  if (!PERSONA_IDS.includes(spec.persona)) out.push(`${at}.persona: unknown persona`);
  const cross = spec.scope === 'cross';
  if (spec.scope !== undefined && !cross) out.push(`${at}.scope: only "cross"`);
  if (!new RegExp(`^${cross ? 'cross' : spec.persona}\\.[a-z][a-z0-9-]*$`).test(spec.id ?? ''))
    out.push(`${at}.id: must be "${cross ? 'cross' : '<persona>'}.<card>" in kebab case`);
  for (const k of ['title', 'question', 'emptyText'] as const) {
    const v = spec[k];
    if (!text(v)) out.push(`${at}.${k}: missing`);
    else if (!sentence(v)) out.push(`${at}.${k}: sentence case, no exclamation marks, no long dashes`);
  }
  if (spec.errorText !== undefined && !sentence(spec.errorText)) out.push(`${at}.errorText: sentence case`);
  if (!Array.isArray(spec.sources) || spec.sources.length === 0) out.push(`${at}.sources: at least one category`);
  else
    for (const s of spec.sources)
      if (!SOURCE_CATEGORIES.includes(s)) out.push(`${at}.sources: "${String(s)}" is not a source category`);
  if (spec.privacy !== undefined && spec.privacy !== 'restricted') out.push(`${at}.privacy: only "restricted"`);
  if (!Array.isArray(spec.takes) || spec.takes.length !== (cross ? 1 : 4))
    return [...out, `${at}.takes: exactly ${cross ? 'one (a cross-area card is built once)' : 'four'}`];
  const seen = new Set<string>();
  spec.takes.forEach((t, i) => {
    const ta = `${at}.takes[${i}]`;
    if (!KEBAB.test(t.id ?? '')) out.push(`${ta}.id: kebab case`);
    if (seen.has(t.id)) out.push(`${ta}.id: "${t.id}" repeats`);
    seen.add(t.id);
    if (!text(t.label) || !sentence(t.label)) out.push(`${ta}.label: sentence case`);
    if (!t.kinds || !EXEC_VIEW_KINDS.includes(t.kinds.a) || !EXEC_VIEW_KINDS.includes(t.kinds.b))
      out.push(`${ta}.kinds: both treatments need a known kind`);
    else if (t.kinds.a === t.kinds.b) out.push(`${ta}.kinds: treatments must differ in kind (both are ${t.kinds.a})`);
    if (data === undefined) return;
    for (const d of ['a', 'b'] as TreatmentId[]) {
      let view: ExecView;
      try {
        view = t[d](data);
      } catch (e) {
        out.push(`${ta}.${d}: threw ${(e as Error).message}`);
        continue;
      }
      if (view?.kind !== t.kinds?.[d]) out.push(`${ta}.${d}: returned ${String(view?.kind)}, declared ${t.kinds?.[d]}`);
      out.push(...checkView(view, `${ta}.${d}`));
    }
  });
  if (data !== undefined) {
    try {
      const level = spec.attention(data);
      if (!LEVELS.includes(level)) out.push(`${at}.attention: returned ${String(level)}`);
    } catch (e) {
      out.push(`${at}.attention: threw ${(e as Error).message}`);
    }
  }
  return out;
}
