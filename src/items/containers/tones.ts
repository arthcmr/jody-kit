import { neutrals, templateTints } from '../../tokens/palette';
import type { Tone } from '../../board/core/layout/templates';

/** The color of a template cell tone (templates/templates.js `T`); grey for unknown tones. */
export const toneColor = (tone: Tone | string | undefined): string =>
  (templateTints as Record<string, string>)[tone || 'grey'] ?? templateTints.grey;

/** White text on colored pills (stays white in dark mode). */
export const ON_TINT = neutrals.knob;

/** Cell fill and stroke (items/Frame.jsx:80-86). */
export const cellLook = (tint: string, hot: boolean) => ({
  background: hot ? `color-mix(in srgb, ${tint} 16%, var(--panel))` : `color-mix(in srgb, ${tint} 7%, var(--panel))`,
  borderColor: hot ? tint : `color-mix(in srgb, ${tint} 28%, var(--pline))`,
  boxShadow: hot ? `0 0 0 4px color-mix(in srgb, ${tint} 18%, transparent)` : 'none',
});

/** Zone background shared by Links, Matrix and the Archive (`ZONE_BG`, items/Matrix.jsx:12). */
export const ZONE_BG = 'color-mix(in srgb, var(--panel) 55%, var(--canvas))';
