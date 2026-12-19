// Public entry for jody-kit/board/handles: the handles and cursors overlay, its pure math, and a fake runtime for tests.
export { HandlesOverlay, type HandlesOverlayProps } from './HandlesOverlay';
export { default } from './HandlesOverlay';
export { createOverlay, pageSpec, type OverlayOptions, type OverlayHandle } from './overlay';
export { CURSOR_CSS, CURSOR_KINDS, HANDLES_CSS, LAYER_CSS, type CursorKind } from './css';
export { HandlesRuntimeContext, HandlesRuntimeProvider, useHandlesRuntime } from './context';
export * as handleGeometry from './core/geometry';
export type { Geo, HandleCtx, LookBag, CornerSet } from './core/geometry';
export {
  buildGlyph,
  createCursorCache,
  cursorUrl,
  glyphLook,
  rotBucket,
  RZ,
  ROTATE,
  type BuiltGlyph,
  type CursorCache,
  type GlyphSpec,
  type GlyphLook,
} from './core/cursor';
export { pickCursor, resizeSpec, rotateSpec, type CursorChoice, type CursorInput } from './core/cursorPick';
export {
  createFakeRuntime,
  defaultCaps,
  defaultRadius,
  emptySessionState,
  type FakeRuntime,
  type FakeRuntimeOptions,
} from './testing/fakeRuntime';
export { driveFakeRuntime, resizeBox, type FakeDriverOptions } from './testing/driver';
