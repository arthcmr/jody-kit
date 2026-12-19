// Chrome icons: the top bar, bottom bars and panel switches. Source paths are jody-app extension/src/newtab/... .
import { createIcon } from './createIcon';

/** Layers, the Planning tab (focus/TopBar.jsx:64). */
export const IconLayers = createIcon('IconLayers', '0 0 24 24', <path d="M12 3 3 8l9 5 9-5-9-5ZM3 13l9 5 9-5" />);

/** Target, the Focus tab (focus/TopBar.jsx:68-71). */
export const IconTarget = createIcon(
  'IconTarget',
  '0 0 24 24',
  <>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="4" />
  </>,
);

/** Palette, the Design tab (focus/TopBar.jsx:75-80). */
export const IconPalette = createIcon(
  'IconPalette',
  '0 0 24 24',
  <>
    <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8Z" />
    <circle cx="7.5" cy="11" r="1" />
    <circle cx="10.5" cy="7.5" r="1" />
    <circle cx="15" cy="8" r="1" />
  </>,
);

/** History: a counter-clockwise arrow around clock hands (focus/TopBar.jsx:115). */
export const IconHistory = createIcon(
  'IconHistory',
  '0 0 24 24',
  <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2" />,
);

/** Sliders, Settings (focus/TopBar.jsx:171). */
export const IconSliders = createIcon(
  'IconSliders',
  '0 0 24 24',
  <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />,
);

/** Fit the board to the window: four corners (focus/TopBar.jsx:320). */
export const IconZoomFit = createIcon('IconZoomFit', '0 0 24 24', <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />);

/** Speaker, muted (focus/TopBar.jsx:534, volume 0). */
export const IconVolumeMuted = createIcon(
  'IconVolumeMuted',
  '0 0 24 24',
  <path d="M11 5 6 9H2v6h4l5 4V5ZM22 9l-6 6M16 9l6 6" />,
);

/** Speaker, one wave (focus/TopBar.jsx:534, volume under 0.5). */
export const IconVolumeLow = createIcon(
  'IconVolumeLow',
  '0 0 24 24',
  <path d="M11 5 6 9H2v6h4l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7" />,
);

/** Speaker, two waves (focus/TopBar.jsx:534, volume from 0.5). */
export const IconVolumeHigh = createIcon(
  'IconVolumeHigh',
  '0 0 24 24',
  <path d="M11 5 6 9H2v6h4l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />,
);

/** Chat bubble (focus/TopBar.jsx:703). */
export const IconChat = createIcon(
  'IconChat',
  '0 0 24 24',
  <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />,
);

/** Two sparkles, Updates (focus/TopBar.jsx:723-724). */
export const IconSparkles = createIcon(
  'IconSparkles',
  '0 0 24 24',
  <>
    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
    <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
  </>,
);

/** Two music notes, the legacy Music button (focus/TopBar.jsx:601-603). */
export const IconMusic = createIcon(
  'IconMusic',
  '0 0 24 24',
  <>
    <path d="M9 18V5l12-2v13" />
    <circle cx="6" cy="18" r="3" />
    <circle cx="18" cy="16" r="3" />
  </>,
);

/** The small music note in the music chip, `NoteGlyph` (focus/TopBar.jsx:418-422). */
export const IconNote = createIcon(
  'IconNote',
  '0 0 24 24',
  <>
    <path d="M9 18V6l10-2v12" />
    <circle cx="6.5" cy="18" r="2.5" />
    <circle cx="16.5" cy="16" r="2.5" />
  </>,
  { strokeWidth: 2.2 },
);

/** Sidebar toggle, panel on the left (focus/DockedPanels.jsx:267-269). */
export const IconSidebarLeft = createIcon(
  'IconSidebarLeft',
  '0 0 24 24',
  <>
    <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
    <path d="M9 5v14" />
  </>,
  { strokeLinejoin: undefined },
);

/** Sidebar toggle, panel on the right (focus/DockedPanels.jsx:267-269). */
export const IconSidebarRight = createIcon(
  'IconSidebarRight',
  '0 0 24 24',
  <>
    <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
    <path d="M15 5v14" />
  </>,
  { strokeLinejoin: undefined },
);

/** Two sliders, the Design system button (design/DesignChrome.jsx:340-344). */
export const IconDesignSystem = createIcon(
  'IconDesignSystem',
  '0 0 24 24',
  <>
    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="10" cy="17" r="2" />
  </>,
  { strokeLinejoin: undefined },
);

/** Refresh: a circular arrow (tasks/SlackCard.jsx:137-139). */
export const IconRefresh = createIcon('IconRefresh', '0 0 24 24', <path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" />, {
  strokeWidth: 2.2,
  strokeLinejoin: undefined,
});

/** Reset: a counter-clockwise arrow (lab/labHints.js:464). */
export const IconReset = createIcon(
  'IconReset',
  '0 0 24 24',
  <>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </>,
  { strokeWidth: 2.4 },
);
