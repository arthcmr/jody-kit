import type { Capabilities, Item, ItemApi, Op, Rollup } from '../core/types';

export interface MockApiOptions<T extends Item> {
  selected?: boolean;
  editing?: boolean;
  docked?: boolean;
  folded?: boolean;
  caps?: Capabilities;
  children?: Item[];
  rollup?: Rollup;
  /** Called with the next item whenever the component updates itself. */
  onChange?: (next: T) => void;
  /** Called with raw ops from api.apply. */
  onOps?: (ops: Op[], label: string) => void;
  onRemove?: () => void;
  onSelect?: () => void;
  onEditing?: (on: boolean) => void;
  /** Called by api.dock with the side. */
  onDock?: (side: 'left' | 'right') => void;
  /** Called by api.undock. */
  onUndock?: () => void;
}

/**
 * An ItemApi for rendering a widget's content component outside a board (stories, unit tests,
 * docked previews). Updates are reported through the callbacks; nothing is stored here.
 */
export function mockApi<T extends Item>(item: T, o: MockApiOptions<T> = {}): ItemApi<T> {
  return {
    item,
    selected: o.selected ?? false,
    editing: o.editing ?? false,
    docked: o.docked ?? !!item.dock,
    folded: o.folded ?? !!item.fold,
    caps: o.caps ?? {},
    children: o.children ?? [],
    rollup: o.rollup,
    update: (data) => o.onChange?.({ ...item, data: { ...item.data, ...data } }),
    patch: (set) => o.onChange?.({ ...item, ...set } as T),
    apply: (ops, label) => o.onOps?.(ops, label),
    remove: () => o.onRemove?.(),
    select: () => o.onSelect?.(),
    setEditing: (on) => o.onEditing?.(on),
    toggleFold: () => o.onChange?.({ ...item, fold: !item.fold }),
    dock: (side) => o.onDock?.(side),
    undock: () => o.onUndock?.(),
  };
}
