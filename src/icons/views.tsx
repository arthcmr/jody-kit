// View and layout icons: board or list view, expand, fold and open all.
import { createIcon } from './createIcon';

/** Board view: a 2 by 2 grid (focus/TopBar.jsx:144-149). */
export const IconBoardView = createIcon(
  'IconBoardView',
  '0 0 24 24',
  <>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </>,
);

/** List view: bulleted rows (focus/TopBar.jsx:152). */
export const IconListView = createIcon(
  'IconListView',
  '0 0 24 24',
  <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
);

/** Expand: two diagonal arrows out (lab/LabLayers.jsx:619, 664). */
export const IconExpand = createIcon('IconExpand', '0 0 24 24', <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />, {
  strokeWidth: 2,
});

/** Fold all: chevrons pointing in (lab/labHints.js:465). */
export const IconFoldAll = createIcon('IconFoldAll', '0 0 24 24', <path d="M7 20l5-5 5 5M7 4l5 5 5-5" />, {
  strokeWidth: 2,
});

/** Open all: chevrons pointing out (lab/labHints.js:466). */
export const IconOpenAll = createIcon('IconOpenAll', '0 0 24 24', <path d="M7 15l5 5 5-5M7 9l5-5 5 5" />, {
  strokeWidth: 2,
});
