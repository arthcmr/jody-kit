import type { IconComponent } from './createIcon';
import * as primitives from './primitives';
import * as toolbar from './toolbar';
import * as views from './views';
import * as board from './board';
import * as cards from './cards';
import * as lab from './lab';
import * as connectors from './connectors';
import * as cursors from './cursors';
import * as brand from './brand';

const isIcon = (v: unknown): v is IconComponent =>
  typeof v === 'object' &&
  v !== null &&
  '$$typeof' in v &&
  'displayName' in v &&
  typeof (v as { displayName?: unknown }).displayName === 'string';
const pick = (mod: Record<string, unknown>, names?: string[]) =>
  Object.entries(mod).filter(([k, v]) => (names ? names.includes(k) : k.startsWith('Icon')) && isIcon(v)) as Array<
    [string, IconComponent]
  >;

/** Every `createIcon` component by name, grouped as the files are. Use it for galleries and tests. */
export const ICON_GROUPS: Record<string, Record<string, IconComponent>> = {
  primitives: Object.fromEntries(pick(primitives)),
  toolbar: Object.fromEntries(pick(toolbar)),
  views: Object.fromEntries(pick(views)),
  board: Object.fromEntries(pick(board)),
  cards: Object.fromEntries(pick(cards)),
  lab: Object.fromEntries(pick(lab)),
  connectors: Object.fromEntries(pick(connectors)),
  cursors: Object.fromEntries(pick(cursors, ['JodyCursorArrow', 'JodyCursorArrowOrange'])),
  brand: Object.fromEntries(pick(brand, ['GoogleG'])),
};

/** Name to component map of every kit icon (all of them take `IconProps`). */
export const ICONS: Record<string, IconComponent> = Object.assign({}, ...Object.values(ICON_GROUPS));
