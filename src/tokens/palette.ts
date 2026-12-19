// Every other literal color jody-app hard-codes that kit components need. Palettes of many entries (sticky, stickers, section
// strokes) are in colors.ts; theme colors are CSS variables in tokens.css. Components reference these constants instead of
// writing hex values (rule 5 of docs/BUILD_GUIDE.md). Each entry names where jody-app uses it (paths under extension/src/newtab).
// Values are kept exactly, including near-duplicates (three blues, five reds): docs/09 lists them for a later cleanup.

/** Board guides and handles (lab/labState.js TUNED, cursors/engine.js). */
export const board = {
  /** Classic alignment guide, the pink line (board/Board.jsx Guides, guideLook "classic"). */
  guideClassic: '#F24E8E',
  /** Figma-look guide line (lab/labState.js guideCol). */
  guideLine: '#FFD5A1',
  /** Crosses and ticks on the Figma-look guides (guideMark), same blue as the handles. */
  guideMark: '#65ADFF',
  /** Handle blue: held corner arcs, join seam, pill, port dots, selected connector (cColHeld, cursors/engine.js, lab/LabLayers.jsx). Also `--jd-blue`. */
  handleBlue: '#65ADFF',
  /** The Jody cursor blue and the lab accent: selection of the cursor engine, safe area, switches (cursors/engine.js `hex`, lab/labState.js safeCol default). */
  cursorBlue: '#1180FF',
  /** Corner arc grey at rest, shipped value (lab/labState.js TUNED cColGrey). jody-app's CSS fallback for `--jd-grey` is #E5E5E5. */
  cornerGrey: '#D7D7D7',
  /** Corner arc grey in dark mode (cColGreyDark). */
  cornerGreyDark: '#4A4A4A',
  /** Connector arrow stroke (lab/labState.js TUNED arrowCol; the code default is #8C8C8C). */
  connector: '#ADADAD',
  /** Join slot dashed outline and fill (lab/LabLayers.jsx JoinFigma): rgb channels with the alpha used. */
  joinSlotStroke: 'rgba(57, 126, 247, 0.35)',
  /** Join slot outline when it opens between two connected cards (InsertSlot). */
  joinSlotStrokeInsert: 'rgba(57, 126, 247, 0.45)',
  /** Join slot gradient start, at the seam (alpha .10) and its end (.01); InsertSlot ends at .03. */
  joinSlotFrom: 'rgba(57, 146, 247, 0.10)',
  /** Join slot gradient end (JoinFigma). */
  joinSlotTo: 'rgba(57, 126, 247, 0.01)',
  /** Join slot wash under the gradient. */
  joinSlotWash: 'rgba(157, 203, 255, 0.05)',
  /** Glow inside the card it joins (lab/LabLayers.jsx): handle blue at 30%. */
  joinGlow: 'rgba(101, 173, 255, 0.3)',
  /** Mid-tab and dragAssist preview fill: handle blue at 6%. */
  previewFill: 'rgba(101, 173, 255, 0.06)',
  /** Safe-area strip stroke, fill and glow in the shipped look (lab/labState.js TUNED stripCol, stripFill, glowCol). */
  stripStroke: '#FF9257',
  /** Safe-area strip fill. */
  stripFill: '#FFD5A1',
  /** Safe-area glow. */
  safeGlow: '#FFAC80',
  /** Safe-area dashed outline (TUNED safeCol, safeFill). */
  safeStroke: '#F77C39',
  /** Debug overlay (Show areas, lab only): red 600. */
  debug: '#E11D48',
  /** Show-areas zone colors by side (lab/LabLayers.jsx ZC): east, west, north, south. */
  zoneSides: { e: '#65ADFF', w: '#7B61FF', n: '#16A34A', s: '#F59E0B' },
  /** Held-card wash over a card that will be split (lab-wash-in): white at 88%. */
  joinWash: 'rgba(255, 255, 255, 0.88)',
} as const;

/** The agent's marks on the board. */
export const agent = {
  /** Jody orange, the pre-D-31 brand color; still the question sticker, minimap marker, and the `q-attn` pulse (lib/colors.js, board/MiniMap.jsx). */
  orange: '#FF5B14',
  /** `q-attn` pulse target: near black (styles.css q-color). */
  questionAlt: '#111111',
  /** Orange gradient button, accent orange variant (styles.css .jd-btn.jody). */
  orangeGradient: ['#FF7E29', '#FF8D29'] as const,
  /** Text on the orange gradient button. */
  onOrange: '#141413',
} as const;

/** Mini map (board/MiniMap.jsx). */
export const minimap = {
  /** Sections, templates and other zones. */
  zone: '#E6E4DE',
  /** Media and players. */
  media: '#BDBAB2',
  /** Cards and widgets. */
  card: '#FFFFFF',
  /** The viewport rectangle (Jody orange). */
  viewport: '#FF5B14',
} as const;

/** Recording, drawing and "live" red (several reds exist in the app; these are the ones components use). */
export const reds = {
  /** Today marker in the calendar, record dot, mic live, recording hint (templates/Calendar.jsx, dock/Dock.jsx, tasks/VoiceRec.jsx, record/ink.js tip). */
  today: '#E5484D',
  /** Pen ink on screen recordings (record/ink.js strokeStyle; overlays/ColorPicker.jsx first swatch). */
  penInk: '#FF3B30',
  /** Destructive text and borders: "Delete page", invalid timer input (pages/PlanPages.jsx, focus/TimerPanel.jsx). Same as `--danger` in light. */
  destructive: '#C2332B',
  /** Sticker "Hot" and content-script alerts. */
  flame: '#EF4444',
  /** `mic-live` pulse ring channels (styles.css). */
  micPulse: '239 68 68',
  /** `pulse-ring-warn` ring channels (styles.css). */
  warnPulse: '234 88 12',
  /** YouTube mark on the player card (media/PlayerCard.jsx). */
  youtube: '#FF0033',
} as const;

/** Greys and inks used outside the theme variables. */
export const neutrals = {
  /** Near black: toasts, music chip, hint tag, ink buttons that do not follow the theme (overlays/Overlays.jsx, focus/TopBar.jsx, `.jd-tag`). Same as `--inkp` in light. */
  ink: '#141413',
  /** Second toast and status chip black (overlays/Overlays.jsx). */
  ink2: '#1C1C1C',
  /** Player card and web placeholder black (media/PlayerCard.jsx, board/Board.jsx). */
  player: '#121212',
  /** Toast body text on black. */
  toastBody: '#C9C9C9',
  /** Toast dismiss icon on black. */
  toastDismiss: '#8F8F8F',
  /** Toast action text on black (the dark-mode accent ink). */
  toastAction: '#6EC2FF',
  /** Custom color dialog background (overlays/ColorPicker.jsx). */
  pickerDark: '#1E1E1E',
  /** Link hint: black pill in light, white in dark (styles.css .jd-linkhint). */
  linkHint: { light: { bg: '#000000', fg: '#FFFFFF' }, dark: { bg: '#FFFFFF', fg: '#000000' } },
  /** Connection status dots: connected and not (tasks/ConnCard.jsx, tasks/SlackCard.jsx, widgets/WidgetFrame.jsx). */
  connected: '#3BAA5C',
  /** Not connected. */
  disconnected: '#B4B0A8',
  /** Pre-paint canvas, light and dark (index.html, board/bootPaint.js). Same values as `--canvas`. */
  canvas: { light: '#F2F2F2', dark: '#1E1E1E' },
  /** Range thumb and switch knob (styles.css .jd-range thumb, .lab-sw i). */
  knob: '#FFFFFF',
  /** Warning callout, light and dark (settings/bits.jsx tone "warn"). */
  warnCallout: {
    light: { border: '#E6C9A0', bg: '#FBF3E6', fg: '#7A5316' },
    dark: { border: '#5A4624', bg: '#2A2216', fg: '#E8C88A' },
  },
} as const;

/** Google sign-in button, Google's own light and dark themes (brand.jsx GoogleButton, styles.css .gsi-btn) and the G logo. */
export const google = {
  light: { bg: '#FFFFFF', border: '#747775', fg: '#1F1F1F', hover: '#F8FAFE', active: '#EEF1F6' },
  dark: { bg: '#131314', border: '#8E918F', fg: '#E3E3E3', hover: '#1F1F21' },
  /** The four colors of the G (brand.jsx). */
  logo: { blue: '#4285F4', green: '#34A853', yellow: '#FBBC05', red: '#EA4335' },
} as const;

/** Slack mark (dock/Gallery.jsx SlackLogo). */
export const slack = { cyan: '#36C5F0', green: '#2EB67D', yellow: '#ECB22E', red: '#E01E5A' } as const;

/** The eight template tone names (templates/templates.js `T`). Same set as `Tone` in board/core/layout/templates.ts. */
export type TemplateToneName = 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'grey' | 'teal' | 'pink';

/** Template column and cell tones (templates/templates.js `T`), mixed into the panel with color-mix. Each has a CSS variable `--tone-<name>` in tokens.css. */
export const templateTones: Readonly<Record<TemplateToneName, string>> = {
  blue: '#0B99FF',
  green: '#3BAA5C',
  amber: '#F2A93B',
  red: '#E5484D',
  violet: '#8E6CEF',
  grey: '#8A8A8A',
  teal: '#1FA6A0',
  pink: '#E86BA8',
};

/** Same map as {@link templateTones}, kept for the name used before. */
export const templateTints = templateTones;

/** File type tints on Drive and Files cards (widgets/renderers/Files.jsx `TINT`; model is the CSS literal #555). */
export const fileTints = {
  doc: '#2F6FED',
  sheet: '#1E8E3E',
  deck: '#E8A100',
  slides: '#E8A100',
  pdf: '#D93025',
  image: '#7C5CFF',
  video: '#D6336C',
  audio: '#0CA678',
  model: '#555555',
} as const;

/** Planning matrix quadrant tags (items/Matrix.jsx, focus/PlanView.jsx, board/bootPaint.js). `later` and `inbox` follow the theme (`--inkp`, `--panel2`). */
export const matrixTags = {
  now: { bg: '#FF7E29', fg: '#141413' },
  eliminate: { bg: '#6F6B65', fg: '#FFFFFF' },
  delegate: { bg: '#0B6FDB', fg: '#FFFFFF' },
  jody: { bg: '#0B99FF', fg: '#FFFFFF' },
  /** Status text on a plan sticky, light and dark ink (focus/PlanView.jsx). */
  status: { onLight: '#8A4A12', onDark: '#FFB98A' },
  /** Plan sticky text (focus/PlanView.jsx). */
  planInk: { onLight: '#2A2822', onDark: '#FFFFFF' },
} as const;

/** Blues that are not the accent (docs/09 lists the three-blue cleanup). */
export const blues = {
  /** Brand accent, `--acc` and `--jody` (#0B99FF). */
  accent: '#0B99FF',
  /** Darker accent: chat question bubble, sticky fallback ink, Matrix delegate (overlays/StickyBar.jsx, items/Sticky.jsx). */
  accentDark: '#0B6FDB',
  /** Cursor and lab blue. */
  cursor: '#1180FF',
  /** Handle blue. */
  handle: '#65ADFF',
  /** Figma-style blue for sections (`STROKES.blue`). */
  figma: '#0D99FF',
  /** Chart blue, light and dark (`--viz-1`). */
  chart: { light: '#257DE0', dark: '#338CED' },
} as const;

/** Greens used for "done" and status text. */
export const greens = {
  /** Done sections and OK text, `--ok` light (tasks/Sections.jsx). */
  ok: '#1F7A45',
  /** Online dot in plan pages (pages/PlanPages.jsx). */
  online: '#2BA84A',
  /** Radio station live bars (focus/TopBar.jsx). */
  radio: '#5E8A3E',
} as const;

/** Everything, for the Colors story and for tests. */
export const palette = {
  board,
  agent,
  minimap,
  reds,
  neutrals,
  google,
  slack,
  templateTints,
  fileTints,
  matrixTags,
  blues,
  greens,
} as const;
