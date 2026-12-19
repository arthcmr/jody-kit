// Type scale: the text sizes jody-app actually uses, named, with the Design area role that scales each one (--ts-small, --ts-body,
// --ts-title, --ts-display). Source: newtab/styles.css, the `.board-root [class*='text-[Npx]']` rules (D-86). Sizes are px.

/** The Design area text roles. Stickies scale on their own (`--ts-sticky`). */
export type TextRole = 'small' | 'body' | 'title' | 'display';

/** One named text style. */
export interface TextStyle {
  /** Font size in px at 100%. */
  size: number;
  /** The role that scales it (`--ts-<role>`). */
  role: TextRole;
}

/** Named text styles by size. Tailwind: `text-[11px]` etc., or the kit's `text-2xs` (11px, line height 16px). */
export const TYPE_SCALE = {
  micro: { size: 8.5, role: 'small' },
  nano: { size: 9, role: 'small' },
  tiny: { size: 10, role: 'small' },
  tinyPlus: { size: 10.5, role: 'small' },
  caption: { size: 11, role: 'small' },
  captionPlus: { size: 11.5, role: 'small' },
  small: { size: 12, role: 'small' },
  smallPlus: { size: 12.5, role: 'small' },
  bodySm: { size: 13, role: 'body' },
  body: { size: 13.5, role: 'body' },
  bodyMd: { size: 14, role: 'body' },
  bodyLg: { size: 14.5, role: 'body' },
  title: { size: 15, role: 'title' },
  titlePlus: { size: 15.5, role: 'title' },
  titleMd: { size: 16, role: 'title' },
  titleLg: { size: 17, role: 'title' },
  titleXl: { size: 18, role: 'title' },
  display: { size: 20, role: 'display' },
  display22: { size: 22, role: 'display' },
  display24: { size: 24, role: 'display' },
  display26: { size: 26, role: 'display' },
  display28: { size: 28, role: 'display' },
  display30: { size: 30, role: 'display' },
  display32: { size: 32, role: 'display' },
  display36: { size: 36, role: 'display' },
  display40: { size: 40, role: 'display' },
  /** The headline number of a data card (`text-figure`, `--figure-size`). */
  figure: { size: 34, role: 'display' },
  /** A secondary number (`text-figure-sm`, `--figure-size-sm`). Same size as `display24`. */
  figureSm: { size: 24, role: 'display' },
} as const satisfies Record<string, TextStyle>;

/** A key of `TYPE_SCALE`. */
export type TextStyleName = keyof typeof TYPE_SCALE;

/** Font families (CSS variables in tokens.css). `serif` is new in the kit; `hand` and `logo` load from @fontsource. */
export const FONT_FAMILIES = {
  sans: "'Libre Franklin', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
  hand: 'Caveat, cursive',
  logo: "'Nothing You Could Do', cursive",
  serif: "Georgia, 'Times New Roman', 'Iowan Old Style', serif",
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
} as const;

/** The role a px size belongs to, or null for a size outside the scale. */
export function roleOf(px: number): TextRole | null {
  for (const s of Object.values(TYPE_SCALE)) if (s.size === px) return s.role;
  return null;
}

/** The multipliers the Design area sets, 1 = 100%. */
export type TextScales = Partial<Record<TextRole, number>>;

/** A size after the Design area's per-role scale (what the `--ts-*` rules in lab-look.css compute). Sizes outside the scale are returned unchanged. */
export function scaledSize(px: number, scales: TextScales = {}): number {
  const role = roleOf(px);
  return role ? px * (scales[role] ?? 1) : px;
}
