// The overlay stack: every open Modal, Confirm, Sheet, Popover, Menu and CommandBar registers a layer. Later layers
// sit above earlier ones (z-index grows by Z_STEP) and only the top layer handles Escape, Tab and outside presses.
// `overlayStack` is the kit's one module-level registry; it tracks open overlays only, never app state.
import { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { useIsomorphicLayoutEffect } from '../internal/useEvent';

/** z-index of the first layer. */
export const BASE_Z = 50;
/** z-index distance between two stacked layers. */
export const Z_STEP = 10;

/** z-index for the layer at `index` (0 is the bottom layer), ignoring floors. */
export const layerZ = (index: number): number => BASE_Z + Math.max(0, index) * Z_STEP;

export interface PushOptions {
  /** Lowest z-index this layer may take (a full-screen sheet at z 80 pushes later layers to 90 and up). */
  floor?: number;
}

export interface OverlayStack {
  /** Adds a layer on top (moves it to the top if it is already registered). */
  push(id: string, opts?: PushOptions): void;
  /** Removes a layer. */
  remove(id: string): void;
  /** Position from the bottom, or -1 when not registered. */
  indexOf(id: string): number;
  /** True when `id` is the topmost layer. */
  isTop(id: string): boolean;
  /** Number of open layers. */
  size(): number;
  /** Id of the topmost layer. */
  top(): string | undefined;
  /** z-index of a registered layer, or of the next layer to open when `id` is not registered. */
  zOf(id?: string): number;
  /** Subscribes to changes; returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
}

/** Creates an isolated stack (tests, embedded apps). Components use `overlayStack`. */
export function createOverlayStack(): OverlayStack {
  let layers: Array<{ id: string; floor: number }> = [];
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  // z of each layer: its slot (BASE_Z + i * Z_STEP), raised by its own floor and kept above the layer below it.
  // With no floors this is exactly layerZ(index).
  const zs = () => {
    const out: number[] = [];
    layers.forEach((l, i) => out.push(Math.max(layerZ(i), l.floor, i > 0 ? out[i - 1] + Z_STEP : 0)));
    return out;
  };
  return {
    push(id, opts) {
      layers = [...layers.filter((x) => x.id !== id), { id, floor: opts?.floor ?? 0 }];
      emit();
    },
    remove(id) {
      if (!layers.some((x) => x.id === id)) return;
      layers = layers.filter((x) => x.id !== id);
      emit();
    },
    indexOf: (id) => layers.findIndex((x) => x.id === id),
    isTop: (id) => layers.length > 0 && layers[layers.length - 1].id === id,
    size: () => layers.length,
    top: () => layers[layers.length - 1]?.id,
    zOf(id) {
      const all = zs();
      const i = id === undefined ? -1 : layers.findIndex((x) => x.id === id);
      if (i >= 0) return all[i];
      const n = layers.length;
      return Math.max(layerZ(n), n > 0 ? all[n - 1] + Z_STEP : 0);
    },
    subscribe(l) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}

/** The page-wide stack shared by every kit overlay. */
export const overlayStack: OverlayStack = createOverlayStack();

export interface OverlayLayer {
  /** Stable layer id. */
  id: string;
  /** z-index for this layer's portal; stable while the layer is open. */
  zIndex: number;
  /** True while this layer is the topmost one. Safe to call from listeners. */
  isTop: () => boolean;
}

export interface OverlayLayerOptions {
  /** Lowest z-index for this layer. */
  floor?: number;
}

/**
 * Registers a layer while `active` (before paint, so the first frame already has the right z-index). Calling it
 * several times in one component registers several layers: that lifts every overlay opened later by Z_STEP each.
 */
export function useOverlayLayer(
  active: boolean,
  stack: OverlayStack = overlayStack,
  opts: OverlayLayerOptions = {},
): OverlayLayer {
  const id = useId();
  const floor = opts.floor;
  useIsomorphicLayoutEffect(() => {
    if (!active) return;
    stack.push(id, { floor });
    return () => stack.remove(id);
  }, [active, id, stack, floor]);
  const z = useSyncExternalStore(
    stack.subscribe,
    () => (stack.indexOf(id) >= 0 ? stack.zOf(id) : -1),
    () => -1,
  );
  // Not registered yet (first render of an opening layer): it will land on top.
  const zIndex = z >= 0 ? z : Math.max(stack.zOf(), floor ?? 0);
  const isTop = useRef<() => boolean>(() => false);
  isTop.current = () => stack.isTop(id);
  return { id, zIndex, isTop: () => isTop.current() };
}

/**
 * While `active`, overlays opened afterwards start at z-index `z` or higher. The explicit replacement for calling
 * `useOverlayLayer` several times: a full-screen sheet at z 80 calls `useOverlayFloor(90)`.
 */
export function useOverlayFloor(z: number, active = true, stack: OverlayStack = overlayStack): void {
  useOverlayLayer(active, stack, { floor: z - Z_STEP });
}

/**
 * Calls `onEscape` when Escape is pressed while this layer is the top one. A document-level keydown listener in the
 * bubble phase that ignores events another handler already consumed (`preventDefault`), so a field that uses Escape
 * itself, or an app's capture-phase handler that stops propagation, keeps priority.
 */
export function useLayerEscape(layer: OverlayLayer, active: boolean, onEscape: () => void): void {
  const cb = useRef(onEscape);
  cb.current = onEscape;
  const layerRef = useRef(layer);
  layerRef.current = layer;
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || !layerRef.current.isTop()) return;
      e.preventDefault();
      cb.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active]);
}

/** Current z-index the next overlay would get (tooltips use it to float above everything without registering). */
export function useNextLayerZ(stack: OverlayStack = overlayStack): number {
  return useSyncExternalStore(
    stack.subscribe,
    () => stack.zOf(),
    () => BASE_Z,
  );
}
