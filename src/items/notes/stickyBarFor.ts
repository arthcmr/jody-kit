// Maps a sticky's ItemApi to StickyBar props, so the board layer only positions the bar.
import type { ItemApi } from '../../board/core/types';
import { stickyKey } from '../../tokens/colors';
import { addSubNoteOps, canHoldSteps, setSizeOps, stepsIn, takeOutOps } from './noteOps';
import type { StickyBarProps } from './StickyBar';
import type { NoteApiExtras, StickyData, StickyFormat, StickyItem } from './types';

/** The format state a sticky shows in its bar. */
export function stickyFormat(item: StickyItem, opts: { stickyDefaults?: boolean } = {}): StickyFormat {
  const d: StickyData = item.data;
  const small = d.size === 'small' || !!item.parent;
  return {
    color: stickyKey({ color: d.color, colorSet: d.colorSet, by: item.by }, opts),
    font: d.font || 'sans',
    fs: d.fs || null,
    bold: !!d.bold,
    strike: !!d.strike,
    href: d.href || '',
    list: !!d.list,
    align: d.align || (small ? 'left' : 'center'),
    size: d.size === 'small' ? 'small' : 'main',
  };
}

export interface StickyBarForOptions {
  /** jody-app flag `cards.stickyDefaults`. */
  stickyDefaults?: boolean;
  /** Jody's breakdown for this sticky. */
  onBreakdown?(item: StickyItem): void;
  /** Hide ("shy"). Default: toggles `data.shy`. Pass null to leave the control out. */
  onToggleHidden?: ((item: StickyItem) => void) | null;
  /** Called after Delete (for example to clear the selection). */
  onDeleted?(item: StickyItem): void;
  /** Id for a new step. */
  newId?(): string;
}

/** StickyBar props for a sticky's ItemApi: format from its data, every change written back through the api. */
export function stickyBarFor(
  api: ItemApi<StickyItem> & NoteApiExtras,
  opts: StickyBarForOptions = {},
): Pick<
  StickyBarProps,
  | 'value'
  | 'onChange'
  | 'kind'
  | 'hasSteps'
  | 'canHoldSteps'
  | 'onSize'
  | 'onAddStep'
  | 'onBreakdown'
  | 'onTakeOut'
  | 'hidden'
  | 'onToggleHidden'
  | 'onDelete'
> {
  const item = api.item;
  const steps = stepsIn(api.children);
  const step = !!item.parent;
  const hide = opts.onToggleHidden;
  return {
    value: stickyFormat(item, opts),
    onChange: (patch) => api.update(patch, { label: 'Format' }),
    kind: step ? 'step' : 'main',
    hasSteps: steps.length > 0,
    canHoldSteps: canHoldSteps(item),
    onSize: (size) => {
      const ops = setSizeOps(item, size, steps.length > 0);
      if (ops.length) api.apply(ops, size === 'small' ? 'Small size' : 'Main size');
    },
    onAddStep: () => api.apply(addSubNoteOps(item, api.children, opts.newId?.() ?? api.newId?.()), 'Add a step'),
    onBreakdown: opts.onBreakdown ? () => opts.onBreakdown!(item) : undefined,
    onTakeOut: step ? () => api.apply(takeOutOps(item, api), 'Take out') : undefined,
    hidden: !!item.data.shy,
    onToggleHidden:
      hide === null ? undefined : () => (hide ? hide(item) : api.update({ shy: !item.data.shy }, { label: 'Hide' })),
    onDelete: () => {
      api.remove();
      opts.onDeleted?.(item);
    },
  };
}
