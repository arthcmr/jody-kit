// Internal helpers. Not a public subpath; modules import these files directly.
export { cx, type ClassPart } from './cx';
export { memoryStorage, browserStorage, readJson, type StorageAdapter } from './storage';
export { usePersistentState } from './persistent';
export { prefersReducedMotion, useReducedMotion, motionMs } from './motion';
export { useStableId } from './id';
export { useEvent, useLatest, useIsomorphicLayoutEffect } from './useEvent';
export { mergeRefs, setRef, useMergedRefs } from './mergeRefs';
export { useControllable, type ControllableOptions } from './controllable';
export {
  useMediaQuery,
  useIsPhone,
  useIsCoarse,
  useIsTouch,
  matchesQuery,
  mql,
  PHONE_QUERY,
  MOBILE_QUERY,
  TOUCH_QUERY,
  COARSE_QUERY,
} from './media';
export { usePresence, type Presence } from './presence';
export { useScrollLock, type ScrollLockOptions } from './scrollLock';
export {
  useFocusTrap,
  useRestoreFocus,
  useReturnFocus,
  getFocusable,
  FOCUSABLE_SELECTOR,
  type FocusTarget,
  type FocusTrapOptions,
} from './focus';
export { useOutsidePress, OUTSIDE_IGNORE_ATTR, type OutsidePressOptions } from './outside';
export {
  computePosition,
  usePosition,
  parsePlacement,
  type Align,
  type Side,
  type Placement,
  type Rect,
  type ComputePositionInput,
  type PositionResult,
  type PositionAnchor,
  type UsePositionOptions,
  type UsePositionResult,
} from './position';
export { useSwipeDismiss, SWIPE_DISMISS_PX, type SwipeDirection, type SwipeHandlers } from './swipe';
export { fuzzyScore, type Searchable } from './fuzzy';
export { ClockProvider, useClock, useNow, type Clock } from './clock';
