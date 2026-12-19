import type { ComponentType } from 'react';
import type { Item, ItemApi, WidgetDef } from '../core/types';
import { defineWidget as defineCore } from '../core/model';

/** Props every widget content component receives. */
export interface WidgetRenderProps<T extends Item = Item> {
  item: T;
  api: ItemApi<T>;
}

/** Icon components take at least a size. */
export type WidgetIcon = ComponentType<{ size?: number | string; className?: string }>;

/** A widget declaration with a React render component. */
export type BoardWidgetDef<T extends Item = Item> = WidgetDef<T, ComponentType<WidgetRenderProps<T>>, WidgetIcon>;

/** Any registered widget, for lists. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyWidgetDef = BoardWidgetDef<any>;

/** Declare a widget: content component plus capabilities. No interaction code goes in the component. */
export function defineWidget<T extends Item = Item>(def: BoardWidgetDef<T>): BoardWidgetDef<T> {
  return defineCore(def) as BoardWidgetDef<T>;
}
