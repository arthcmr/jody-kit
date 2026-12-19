import { createContext, useContext, type ReactNode } from 'react';
import type { DropPreview, Intent } from '../../board/core/types';

/** What the board tells container items while they render: the drop intent of the current drag and the zoom. */
export interface ContainerView {
  /** The board's current intent (`SessionState.intent`). A `drop` intent on a container lights it up. */
  intent?: Intent | null;
  /** Camera scale. Sections read it to move their chips inside when small on screen. Default 1. */
  zoom?: number;
  /** Today as 'YYYY-MM-DD' (the calendar marker). Default: the host clock. */
  today?: string;
}

const Ctx = createContext<ContainerView>({});

export interface ContainerViewProviderProps {
  /** Intent, zoom and today. */
  value: ContainerView;
  /** The board. */
  children?: ReactNode;
}

/** Gives container items the drag intent and zoom. Optional: without it nothing lights up and zoom is 1. */
export function ContainerViewProvider({ value, children }: ContainerViewProviderProps) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The drop preview over item `id`, or null. `override` (a prop) wins when it is not undefined. */
export function useDropPreview(id: string, override?: DropPreview | null): DropPreview | null {
  const { intent } = useContext(Ctx);
  if (override !== undefined) return override;
  return intent && intent.kind === 'drop' && intent.targetId === id ? intent.preview : null;
}

/** Camera zoom from the provider (1 without one). `override` wins. */
export function useZoom(override?: number): number {
  const { zoom } = useContext(Ctx);
  return override ?? zoom ?? 1;
}

/** Today from the provider, else the host clock. */
export function useToday(override?: string): string {
  const { today } = useContext(Ctx);
  if (override) return override;
  if (today) return today;
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
