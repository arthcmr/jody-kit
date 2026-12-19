// Public entry for jody-kit/feedback: toasts, Jody reply bubbles, inline notices and error boundaries.
export {
  createToaster,
  toast,
  defaultToaster,
  defaultDuration,
  systemClock,
  type Toaster as ToasterStore,
  type ToasterOptions,
  type ToastFunction,
  type ToastOptions,
  type ToastItem,
  type ToastAction,
  type ToastTone,
  type ToastDismissReason,
  type Clock,
} from './toastQueue';
export { Toaster, type ToasterProps, type ToasterPlacement, type ToasterLabels } from './Toaster';
export {
  createBubbles,
  bubbleStatus,
  type BubbleStore,
  type BubbleStoreOptions,
  type BubbleItem,
  type BubbleStatus,
  type BubblePatch,
  type SayOptions,
} from './bubbleStore';
export { Bubble, type BubbleProps, type BubbleLabels } from './Bubble';
export { Bubbles, type BubblesProps, type BubblesAnchor } from './Bubbles';
export { Notice, Banner, type NoticeProps, type BannerProps, type NoticeTone, type NoticeAction } from './Notice';
export { ErrorLine, type ErrorLineProps } from './ErrorLine';
export { Safe, type SafeProps } from './Safe';
export { ItemSafe, type ItemSafeProps, type ItemSafeLabels } from './ItemSafe';
export { AppSafe, type AppSafeProps, type AppSafeLabels } from './AppSafe';
export type { BoundaryReporting } from './Boundary';
export {
  isStaleBuild,
  makeCrashInfo,
  appendCrash,
  readCrashLog,
  writeCrash,
  allowReload,
  CRASH_LOG_KEY,
  RELOADED_AT_KEY,
  CRASH_LOG_LIMIT,
  RELOAD_THROTTLE_MS,
  type CrashInfo,
} from './safetyCore';
