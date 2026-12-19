import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { DropPreview, Intent } from '../../board/core/types';

/** A live camera: what `runtime.camera` offers. Items read it to switch things at an exact zoom without re-rendering on every frame. */
export interface CameraSource {
  get(): { z: number };
  subscribe(listener: () => void): () => void;
}

/** What the board tells container items while they render: the drop intent of the current drag, the zoom and the look settings. */
export interface ContainerView {
  /** The board's current intent (`SessionState.intent`). A `drop` intent on a container lights it up. */
  intent?: Intent | null;
  /** Camera scale, rounded (the board refreshes it in steps). Default 1. */
  zoom?: number;
  /** The live camera. Sections use it for the exact zoom at which their grip appears (`gripMinZ`); without it they use `zoom`. */
  camera?: CameraSource;
  /** Ids of the selected items. Cards that take the pointer only when alone in the selection (Markdown, PDF) read it. */
  selection?: readonly string[];
  /** The board's look settings (`settings.look`). Sections read the `grip*` keys from it; missing keys use the defaults. */
  look?: Readonly<Record<string, number | string | boolean>>;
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

/** Camera zoom from the provider (1 without one), refreshed in steps. `override` wins. */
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

/** A numeric look setting from the provider, else `fallback`. Zero is a valid value. */
export function useLookNumber(key: string, fallback: number): number {
  const { look } = useContext(Ctx);
  const v = look?.[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

/** Whether the zoom is at least `percent` (100 is the board's full size). Re-renders only when it crosses. `override` is a zoom scale. */
export function useZoomAtLeast(percent: number, override?: number): boolean {
  const { zoom, camera } = useContext(Ctx);
  const at = (z: number) => z * 100 >= percent - 1e-3;
  const live = useSyncExternalStore(
    (l) => (camera && override === undefined ? camera.subscribe(l) : () => {}),
    () => (camera && override === undefined ? at(camera.get().z) : true),
    () => true,
  );
  if (override !== undefined) return at(override);
  return camera ? live : at(zoom ?? 1);
}

/**
 * Whether item `id` is the only selected item (D-115). With a `selection` from the provider that is exact; without one
 * it is `selected`, the item's own flag.
 */
export function useSoleSelected(id: string, selected: boolean): boolean {
  const { selection } = useContext(Ctx);
  return selection ? selection.length === 1 && selection[0] === id : selected;
}
