// jody-kit Tailwind 3 preset.
//
// Consumer setup (jody-app, both the boot and the full config):
//   presets: [require('jody-kit/tailwind-preset')]   (or `import kitPreset from 'jody-kit/tailwind-preset'` in ESM configs)
//   content: [..., './node_modules/jody-kit/dist/<subpaths>/**/*.js']
//   and import 'jody-kit/tokens.css' once, on the boot path.
//
// Layout of this file (extension points are marked EXTEND):
//   1. kitBase      document defaults, focus ring, tap targets, scrollbars, modal and sheet motion, reduced motion,
//                   print. Ported from the preset jody-app uses today so the app's look does not shift (docs/03 6.2).
//   2. cssLayers    component CSS files from src/styles (or dist/styles in the published package), registered into
//                   Tailwind's base and components layers. EXTEND by adding files, not by editing this file.
//                   Foundations files: base/{keyframes,animations,global,app-shell}.css, shared.css, lab-look.css, board.css.
//   3. theme        colors (alvo family + jody brand), radii, shadows, fonts, keyframes. EXTEND theme.extend.
//   4. plugins      variants (phone, mobile, touch, coarse), .ui-input, and the layers above.
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('tailwindcss/plugin');
const postcss = require('postcss');

const v = (n) => `rgb(var(${n}) / <alpha-value>)`;
// Board-family tokens are hex values (not channels), so the alpha modifier (bg-panel/50) goes through color-mix.
const h = (n) => ({ opacityValue }) =>
  opacityValue === undefined || String(opacityValue).startsWith('var(') ? `var(${n})` : `color-mix(in srgb, var(${n}) ${Number(opacityValue) * 100}%, transparent)`;

const mobileOrCoarse = '@media screen and (max-width: 767px), screen and (pointer: coarse)';

// ---------------------------------------------------------------------------------------------------------------
// 1. kitBase
/** @type {Record<string, any>} */
// Ported 1:1 from the preset jody-app uses today (keyframes renamed alvo-* to jk-*; nothing references the old names).
const kitBase = {
  // ---- document defaults
  html: {
    '-webkit-font-smoothing': 'antialiased',
    'text-rendering': 'optimizeLegibility',
    '-webkit-tap-highlight-color': 'transparent',
    '-webkit-text-size-adjust': '100%',
    'text-size-adjust': '100%',
  },
  body: { '@apply bg-paper-2 text-ink': {}, 'font-feature-settings': 'var(--font-features)' },
  ':focus-visible': { outline: '2px solid rgb(var(--focus))', 'outline-offset': '2px', 'border-radius': '6px' },
  'input:focus-visible, select:focus-visible, textarea:focus-visible': { outline: 'none' },
  '.tabular-nums, td, th': { 'font-variant-numeric': 'tabular-nums' },
  '*': { 'scrollbar-width': 'thin', 'scrollbar-color': 'rgb(var(--ink-4)) transparent' },
  '::-webkit-scrollbar': { width: '8px', height: '8px' },
  '::-webkit-scrollbar-thumb': { 'background-color': 'rgb(var(--ink-4))', 'border-radius': '9999px' },
  '::-webkit-scrollbar-track': { background: 'transparent' },
  "a, button, label, select, summary, tr, [role='button'], [role='tab'], [role='option'], [role='menuitem'], [role='switch']": {
    'touch-action': 'manipulation',
  },

  // ---- keyframes
  '@keyframes jk-sheet-up': { from: { transform: 'translateY(100%)' } },
  '@keyframes jk-fade-in': { from: { opacity: '0' } },
  '@keyframes jk-side-panel-in': { from: { transform: 'translateX(100%)' } },
  '@keyframes jk-side-panel-out': { to: { transform: 'translateX(100%)' } },
  '@keyframes jk-overlay-out': { to: { opacity: '0' } },
  '@keyframes jk-toast-in': { from: { opacity: '0', transform: 'translateY(10px) scale(0.98)' } },
  '@keyframes jk-drawer-in': { from: { transform: 'translateX(-100%)' } },

  // ---- component classes
  // Consistent focus ring: visible for keyboard users, quiet for mouse.
  '.focus-ring': {
    '@apply outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-paper-2': {},
  },
  // Identical to jk-kbd (src/styles/kbd.css) and jody-app's .kbd (newtab/styles.css:132).
  '.kbd': {
    '@apply inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-md border border-line bg-paper px-1.5 font-sans text-[11px] font-medium text-ink-2 shadow-[0_1px_0_rgb(0_0_0/0.06)]':
      {},
  },
  // Generic report table
  '.tbl': { '@apply w-full text-sm border-separate border-spacing-0': {} },
  '.tbl th': {
    '@apply sticky top-0 z-10 bg-paper text-left text-2xs font-semibold text-ink-3 px-2.5 py-2.5 border-b border-line whitespace-nowrap':
      {},
  },
  '.tbl td': { '@apply px-2.5 py-2 border-b border-line-2 whitespace-nowrap': {}, height: 'var(--row-h)' },
  '.tbl tr:last-child td': { '@apply border-b-0': {} },
  '.tbl .num': { '@apply text-right': {} },
  // Tab strips scroll sideways without showing a second scrollbar.
  '.no-scrollbar': { 'scrollbar-width': 'none' },
  '.no-scrollbar::-webkit-scrollbar': { display: 'none' },

  // Entrance and exit animations. No fill mode on entry: fixed popovers must not retain a transformed containing block.
  '.side-panel-in': { animation: 'jk-side-panel-in 180ms cubic-bezier(0.2, 0.8, 0.2, 1)' },
  '.side-panel-overlay-in': { animation: 'jk-fade-in 180ms ease-out' },
  '.side-panel-closing > .side-panel-in': { animation: 'jk-side-panel-out 180ms ease-in both', 'pointer-events': 'none' },
  '.side-panel-closing > .side-panel-overlay-in': { animation: 'jk-overlay-out 180ms ease-out both' },
  // Modals: the overlay wraps the dialog, so fading it fades both. Phones keep the bottom-sheet slide on entry.
  '@media screen and (min-width: 640px)': { '.modal-fade-in': { animation: 'jk-fade-in 75ms ease-out' } },
  '.modal-closing': { animation: 'jk-overlay-out 75ms ease-out both', 'pointer-events': 'none' },
  '@media (prefers-reduced-motion: reduce)': {
    '.side-panel-in, .side-panel-overlay-in, .side-panel-closing > .side-panel-in, .side-panel-closing > .side-panel-overlay-in, .modal-fade-in, .modal-closing':
      { animation: 'none' },
  },

  '@media screen and (max-width: 639px)': {
    '.m-sheet-in': { animation: 'jk-sheet-up 260ms cubic-bezier(0.2, 0.8, 0.2, 1)' },
    '.m-pop-in': { animation: 'jk-sheet-up 220ms cubic-bezier(0.2, 0.8, 0.2, 1)' },
    '.m-fade-in': { animation: 'jk-fade-in 180ms ease-out' },
    // Bottom sheets: lifted above the on-screen keyboard (--kb-inset, installViewportVars), clear of the notch at
    // the top and of the home indicator at the bottom
    '.m-overlay': { 'padding-bottom': 'var(--kb-inset, 0px)' },
    '.m-sheet': { 'max-height': 'calc(100% - max(0.75rem, env(safe-area-inset-top)))' },
    '.m-safe-b': { 'padding-bottom': 'max(1rem, env(safe-area-inset-bottom))' },
    '.m-safe-b-sm': { 'padding-bottom': 'max(0.75rem, env(safe-area-inset-bottom))' },
    '.safe-pt': { 'padding-top': 'max(0.75rem, env(safe-area-inset-top))' },
  },
  '@media screen and (max-width: 767px)': {
    '.m-drawer-in, .m-drawer': { animation: 'jk-drawer-in 240ms cubic-bezier(0.2, 0.8, 0.2, 1)' },
    '.m-toast-in': { animation: 'jk-toast-in 220ms cubic-bezier(0.2, 0.8, 0.2, 1)' },
    '.safe-header': {
      'padding-top': 'env(safe-area-inset-top)',
      'padding-left': 'max(1rem, env(safe-area-inset-left))',
      'padding-right': 'max(1rem, env(safe-area-inset-right))',
    },
  },

  // Safe areas (notch, home indicator, rounded corners) for the installed app, whose status bar is translucent.
  // env() resolves to 0 on devices without insets, so desktop spacing is unchanged.
  '.safe-sidebar, .safe-drawer': {
    'padding-top': 'max(1rem, env(safe-area-inset-top))',
    'padding-bottom': 'max(1rem, env(safe-area-inset-bottom))',
    'padding-left': 'max(0.75rem, env(safe-area-inset-left))',
  },
  '.safe-toast-b': { bottom: 'max(1rem, calc(env(safe-area-inset-bottom) + 0.5rem))' },
  '.safe-toast-t': { top: 'max(1rem, calc(env(safe-area-inset-top) + 0.5rem))' },

  // Reduced motion. Durations go to 0s, not a tiny non-zero value: the initial transition-property is "all", so
  // any non-zero duration makes every property (an inline height, say) transition and read back stale for a frame,
  // and a virtualized table measuring its own spacer then chases its tail (React error 185).
  '@media screen and (prefers-reduced-motion: reduce)': {
    '.m-sheet-in, .m-pop-in, .m-fade-in, .m-toast-in, .m-drawer-in, .m-drawer': { animation: 'none !important' },
    '*, ::before, ::after': {
      'transition-duration': '0s !important',
      'transition-delay': '0s !important',
      'scroll-behavior': 'auto !important',
    },
  },

  // ---- print: letter, 12 mm by 11 mm margins. The light palette is forced in tokens.css.
  '.print-only': { display: 'none' },
  '@page': { size: 'letter', margin: '12mm 11mm' },
  '@media print': {
    'html, body': { 'font-size': '11px' },
    '.no-print, [data-no-print]': { display: 'none !important' },
    '.print-only': { display: 'block !important' },
    'body, .bg-paper-2': { background: '#fff !important', '-webkit-print-color-adjust': 'exact', 'print-color-adjust': 'exact' },
    section: { 'box-shadow': 'none !important' },
    '.avoid-break': { 'break-inside': 'avoid' },
    '.print-break': { 'break-before': 'page' },
    '.print-keep-next': { 'break-after': 'avoid' },
    '.tbl th': { position: 'static !important' },
    '.tbl thead': { display: 'table-header-group' },
    '.tbl tr': { 'break-inside': 'avoid' },
    // height: any screen row height (a design's --row-h) never applies on paper; rows size to their type
    '.print-tbl th, .print-tbl td': { padding: '3px 6px !important', 'font-size': '9.5px', height: 'auto !important', 'line-height': '1.35' },
    '.print-tbl th': { 'border-bottom': '1px solid #a3a3a3' },
    '.print-tbl td': { 'border-bottom': '1px solid #ececea' },
    // Recharts keeps the pixel size it measured on screen, which overflows narrower print columns.
    // Fit the SVG (it has a viewBox) to its box instead. Recharts 3 puts a zero-size div (width and height 0,
    // overflow visible) between the container and the wrapper, so a wrapper at 100% of it printed as nothing.
    '.recharts-responsive-container': { width: '100% !important' },
    '.recharts-responsive-container > div': { width: '100% !important', height: '100% !important' },
    '.recharts-wrapper': { width: '100% !important', height: '100% !important', 'max-width': '100% !important' },
    '.recharts-wrapper > svg.recharts-surface': { width: '100% !important', height: '100% !important' },
  },
};

// Invisible hit area so compact controls still get a ~44px tap target on touch screens, on both axes.
kitBase[mobileOrCoarse] = {
  ...kitBase[mobileOrCoarse],
  ':where(.tap)': { position: 'relative' },
  '.tap::after': {
    content: "''",
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 'max(calc(100% + 4px), 44px)',
    height: 'max(100%, 44px)',
    transform: 'translate(-50%, -50%)',
  },
};
kitBase['@media screen and (max-width: 767px), screen and (pointer: coarse)']['@media (display-mode: standalone)'] = {
  'html, body': { 'overscroll-behavior-y': 'none' },
};


// ---------------------------------------------------------------------------------------------------------------
// 2. cssLayers. EXTEND: drop a plain CSS file into src/styles and it is picked up, no edit here needed.
//
//   src/styles/*.css        -> components layer (addComponents). jk-* component classes, one file per component or
//                              family (button.css, chip.css, seg.css, pop.css, range.css ...). Tailwind emits a rule
//                              only when its class appears in the consumer's `content`, so the app's boot and full
//                              builds each get only the kit classes they use. `@apply` with preset tokens works.
//   src/styles/base/*.css   -> base layer (addBase). Always emitted: @keyframes, the jd-* alias sheet, global rules.
//   src/styles/index.css    -> NOT registered. It is the Tailwind entry for the prebuilt dist/styles.css.
//   Files whose name starts with "_" are skipped (partials, drafts).
//
// The build copies src/styles to dist/styles (scripts/build-css.mjs); the published package reads from there.
// Files load in alphabetical order; prefix with numbers (10-button.css) if order matters.
const stylesDir = (() => {
  const src = path.join(__dirname, 'src', 'styles');
  return fs.existsSync(src) ? src : path.join(__dirname, 'dist', 'styles');
})();

function readCssDir(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.css') && !f.startsWith('_') && f !== 'index.css')
    .sort()
    .flatMap((f) => {
      const file = path.join(dir, f);
      return postcss.parse(fs.readFileSync(file, 'utf8'), { from: file }).nodes;
    });
}

// Two plugins, not one with a flag: Tailwind caches a context by a hash of the config in which a function counts by its
// source text, so `createPreset({ components: false })` must differ from the full preset in its plugin list.
const baseLayer = plugin(({ addBase }) => {
  const base = readCssDir(path.join(stylesDir, 'base'));
  if (base.length) addBase(base);
});
const componentLayer = plugin(({ addComponents }) => {
  const files = readCssDir(stylesDir);
  if (files.length) addComponents(files);
});

// ---------------------------------------------------------------------------------------------------------------
// 3 and 4. The preset.
/**
 * @param {{ components?: boolean }} [options] `components: false` leaves the kit's component CSS (src/styles/*.css) out.
 * @returns {import('tailwindcss').Config}
 */
const createPreset = ({ components = true } = {}) => ({
  // Same as jody-app's tailwind.config.js: dark mode follows data-theme on <html>.
  darkMode: ['selector', '[data-theme="dark"]'],
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      fontFamily: {
        // jody-app overrides the sans family with Libre Franklin (tailwind.config.js); tokens.css sets --font-sans to match.
        sans: ['"Libre Franklin"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        hand: ['Caveat', 'cursive'],
        logo: ['"Nothing You Could Do"', 'cursive'],
        mono: ['var(--font-mono)'],
        num: ['var(--font-num)'],
        serif: ['var(--font-serif)'],
      },
      fontWeight: { figure: 'var(--figure-weight)' },
      borderRadius: {
        sm: 'var(--radius-2xs)',
        DEFAULT: 'var(--radius-xs)',
        md: 'var(--radius-sm)',
        lg: 'var(--radius)',
        xl: 'var(--radius-lg)',
        '2xl': 'var(--radius-xl)',
        control: 'var(--radius-control)',
        // Board radii (lab card look, D-84). The Design area changes them through --rad-* (applyDesignVars).
        card: 'var(--rad-card)',
        small: 'var(--rad-small)',
        zone: 'var(--rad-zone)',
        sticky: 'var(--rad-sticky)',
        chrome: 'var(--rad-chrome)',
        pop: 'var(--rad-pop)',
      },
      colors: {
        ink: { DEFAULT: v('--ink'), 2: v('--ink-2'), 3: v('--ink-3'), 4: v('--ink-4') },
        line: { DEFAULT: v('--line'), 2: v('--line-2'), strong: v('--line-strong') },
        paper: { DEFAULT: v('--paper'), 2: v('--paper-2'), 3: v('--paper-3'), hover: v('--paper-hover') },
        accent: { DEFAULT: v('--accent'), fg: v('--accent-fg'), soft: v('--accent-soft') },
        focus: v('--focus'),
        sidebar: v('--sidebar'),
        'nav-active': v('--nav-active'),
        'seg-active': v('--seg-active'),
        gain: v('--gain'),
        loss: v('--loss'),
        buy: v('--buy'),
        sell: v('--sell'),
        trade: v('--trade'),
        highlight: v('--highlight'),
        gainsoft: v('--gain-soft'),
        losssoft: v('--loss-soft'),
        warnsoft: v('--warn-bg'),
        warn: v('--warn-fg'),
        warnicon: v('--warn-icon'),
        gainmuted: v('--gain-muted'),
        lossmuted: v('--loss-muted'),
        chart: {
          bar: v('--chart-bar'),
          'bar-2': v('--chart-bar-2'),
          1: v('--chart-1'),
          2: v('--chart-2'),
          3: v('--chart-3'),
          4: v('--chart-4'),
          5: v('--chart-5'),
          6: v('--chart-6'),
          7: v('--chart-7'),
          8: v('--chart-8'),
          gain: v('--chart-gain'),
          loss: v('--chart-loss'),
          grid: v('--chart-grid'),
          axis: v('--chart-axis'),
        },
        // Jody brand (jody-app tailwind.config.js, D-23 / D-31). Channels in tokens.css, light and dark, blue or orange.
        jody: { DEFAULT: v('--jody'), soft: v('--jody-soft'), ink: v('--jody-ink') },
        // Board family (hex tokens in tokens.css). Same names jody-app writes as bg-[color:var(--panel)]; alpha works (bg-panel/50).
        panel: h('--panel'),
        panel2: h('--panel2'),
        pline: h('--pline'),
        chip: h('--chip'),
        mute: h('--mute'),
        canvas: h('--canvas'),
        track: h('--track'),
        acc: h('--acc'),
        'acc-ink': h('--acc-ink'),
        'acc-soft': h('--acc-soft'),
        ok: h('--ok'),
        'ok-soft': h('--ok-soft'),
        inkp: h('--inkp'),
        viz: { DEFAULT: h('--viz-1'), muted: h('--viz-muted'), grid: h('--viz-grid'), plan: h('--viz-plan') },
        // State, attention and heat (tokens.css Part 7, JK-66): text-state-crit-ink, bg-state-warn-soft, bg-attention-act, bg-heat-3.
        state: Object.fromEntries(
          ['good', 'warn', 'crit', 'neutral'].flatMap((t) => [
            [t, h(`--state-${t}`)],
            [`${t}-soft`, h(`--state-${t}-soft`)],
            [`${t}-ink`, h(`--state-${t}-ink`)],
          ]),
        ),
        attention: { watch: h('--attention-watch'), act: h('--attention-act') },
        heat: Object.fromEntries([1, 2, 3, 4, 5].map((n) => [n, h(`--heat-${n}`)])),
        // Destructive red. Channels, so danger/50 works. New in the kit; #C2332B light, #E5484D dark.
        danger: v('--danger'),
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        pop: 'var(--shadow-pop)',
        // Board family: --sh (panels), --card-out (lab card drop shadow), --chrome-out (floating chrome), --card-in (inner light)
        sh: 'var(--sh)',
        'card-out': 'var(--card-out)',
        chrome: 'var(--chrome-out)',
        'card-in': 'var(--card-in)',
      },
      // Layers by name (tokens.css --z-*): z-dock, z-modal, z-guides ... Numeric z-10 to z-50 keep Tailwind's meaning.
      zIndex: Object.fromEntries(
        [
          'hint', 'plan', 'list', 'logo', 'cursor', 'sidebar', 'bar', 'dock-slot', 'dock', 'chrome', 'chrome-panel', 'pages', 'topbar', 'chat',
          'popover', 'music', 'history', 'menu', 'overlay', 'overlay-top', 'modal', 'context',
          'below', 'band', 'wire', 'sticker', 'areas', 'join-glow', 'port', 'pill', 'guides', 'engine', 'lifted', 'draft', 'lab', 'link-pill', 'top',
        ].map((k) => [k, `var(--z-${k})`]),
      ),
      // Motion tokens. Named jk so Tailwind's own duration-*, ease-out and ease-in-out keep their meaning.
      transitionDuration: { fast: 'var(--dur-fast)', base: 'var(--dur)', slow: 'var(--dur-slow)', mode: 'var(--dur-mode)' },
      transitionTimingFunction: {
        jk: 'var(--ease-out)',
        pop: 'var(--ease-pop)',
        sticker: 'var(--ease-sticker)',
        glide: 'var(--ease-glide)',
        settle: 'var(--ease-settle)',
        cursor: 'var(--ease-cursor)',
      },
      fontSize: {
        '2xs': ['0.6875rem', '1rem'],
        // The headline number of a data card and its smaller sibling (tokens.css Part 7). Tabular figures come from `tabular-nums`.
        figure: ['var(--figure-size)', { lineHeight: '1.05', letterSpacing: '-0.02em', fontWeight: 'var(--figure-weight)' }],
        'figure-sm': ['var(--figure-size-sm)', { lineHeight: '1.1', letterSpacing: '-0.015em', fontWeight: 'var(--figure-weight)' }],
      },
      keyframes: {
        'jk-fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'jk-slide-up': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'none' } },
        'jk-sheet-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'none' } },
        'jk-drawer-right': { from: { transform: 'translateX(100%)' }, to: { transform: 'none' } },
        'jk-drawer-left': { from: { transform: 'translateX(-100%)' }, to: { transform: 'none' } },
      },
      animation: {
        'fade-in': 'jk-fade-in 160ms ease-out',
        'slide-up': 'jk-slide-up 200ms ease-out',
        'sheet-up': 'jk-sheet-up 220ms cubic-bezier(.2,.8,.2,1)',
        'drawer-in': 'jk-drawer-right 220ms cubic-bezier(.2,.8,.2,1)',
        'drawer-left': 'jk-drawer-left 220ms cubic-bezier(.2,.8,.2,1)',
      },
    },
  },

  plugins: [
    // phone: below sm (sheets, popovers); mobile: below md; touch: mobile or coarse pointer. Screen only, never print.
    plugin(({ addVariant }) => {
      addVariant('phone', '@media screen and (max-width: 639px)');
      addVariant('mobile', '@media screen and (max-width: 767px)');
      addVariant('touch', '@media screen and (max-width: 767px), screen and (pointer: coarse)');
      // coarse: a finger or stylus drives the page, whatever the width (44 px targets). New in the kit; alvo has no such variant.
      addVariant('coarse', '@media (pointer: coarse)');
    }),
    // iOS zooms into any focused field under 16px; .ui-input marks text fields and selects. A utility so it wins over text-sm.
    plugin(({ addUtilities }) => {
      addUtilities({
        '@media screen and (max-width: 639px), screen and (pointer: coarse)': {
          '.ui-input': { 'font-size': '16px', 'min-height': '2.5rem' },
        },
      });
    }),
    // Generic classes and keyframes, always emitted (addBase), utilities still win because they come later.
    plugin(({ addBase }) => {
      addBase(kitBase);
    }),
    // Kit CSS files (section 2): the base layer always; the component files unless `components: false`. That option
    // is for a boot stylesheet: a rule with no class in its selector (`[data-jk=board] ...`) cannot be dropped by
    // Tailwind's content scan, so a boot build that renders no kit markup would carry those rules for nothing. The
    // stylesheet loaded with the app uses the full preset and gets them all.
    baseLayer,
    ...(components ? [componentLayer] : []),
  ],
});

// The preset itself is the full one. `createPreset` hangs off it, not enumerable, so Tailwind never sees it as a
// config key: `presets: [kitPreset.createPreset({ components: false })]` for a boot stylesheet.
module.exports = createPreset();
Object.defineProperty(module.exports, 'createPreset', { value: createPreset, enumerable: false });
