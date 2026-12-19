// Public entry for jody-kit/tokens: theme helpers, palettes, design variables, motion constants and the type scale.
// The CSS variables ship separately as jody-kit/tokens.css.
export { resolveTheme, applyTheme, watchSystemTheme } from './theme';
export type { Theme, ThemePreference, Accent, Canvas, ApplyThemeOptions } from './theme';

export {
  STICKY_COLORS,
  STICKY_ORDER,
  STICKERS,
  SECTION_STROKES,
  SECTION_TINTS,
  SECTION_STROKE_HEX,
  SECTION_FILLS,
  RAINBOW_GRADIENT,
  isHex,
  colorOf,
  stickyKey,
  stickyColor,
  strokeOf,
} from './colors';
export type {
  StickyColor,
  StickyColorKey,
  StickyLike,
  StickyKeyOptions,
  Sticker,
  StickerKey,
  SectionStrokeKey,
} from './colors';

export {
  palette,
  board,
  agent,
  minimap,
  reds,
  neutrals,
  google,
  slack,
  templateTints,
  templateTones,
  fileTints,
  matrixTags,
  blues,
  greens,
} from './palette';

export type { TemplateToneName } from './palette';

export { DESIGN_KEY, DESIGN_DEF, BUILTIN_SIZES, cleanDesign, applyDesignVars, sizeOf, sizeHook } from './designVars';
export type { DesignValues, ComponentSize, BuiltinSize, SizedItem } from './designVars';

export { DUR, DURATION, EASING, BEZIER, SPRING, HAND, toCssEasing } from './motion';
export type { Bezier, TimedEase } from './motion';

export { TYPE_SCALE, FONT_FAMILIES, roleOf, scaledSize } from './typeScale';
export type { TextRole, TextStyle, TextStyleName, TextScales } from './typeScale';

export { BUILD_VERSION } from './version';
export {
  STATE_TONES,
  ATTENTION_LEVELS,
  HEAT_STEPS,
  VIZ_PLAN,
  stateVar,
  attentionVar,
  maxAttention,
  heatVar,
  heatInkVar,
} from './state';
export type { StateTone, StatePart, AttentionLevel } from './state';
