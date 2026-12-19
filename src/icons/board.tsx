// Board icons: dock tools, section and archive, item badges, resize grips, links. Source paths are jody-app
// extension/src/newtab/... .
import { createIcon } from './createIcon';
import { RECORD_RED } from './brandColors';

/** Select tool: the arrow (dock/Dock.jsx:182). */
export const IconSelect = createIcon('IconSelect', '0 0 24 24', <path d="M4.5 3.2 20 10.4l-7.6 2.2-2.8 7.6Z" />);

/** Pan tool: an open hand (dock/Dock.jsx:183). */
export const IconHand = createIcon(
  'IconHand',
  '0 0 24 24',
  <path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-6-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />,
);

/** Draw tool: a pen (dock/Dock.jsx:184, record/recorder.js:419). */
export const IconPen = createIcon(
  'IconPen',
  '0 0 24 24',
  <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />,
);

/** Section tool and `SectionGlyph`: a frame with a header strip (dock/Dock.jsx:193-196, items/Area.jsx:20-23). */
export const IconSection = createIcon(
  'IconSection',
  '0 0 24 24',
  <>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
    <path d="M3.5 9.5h17M9 9.5v10" />
  </>,
);

/** Record: a ring with the red dot (dock/Dock.jsx:272-275, idle state). The dot keeps its brand red. */
export const IconRecord = createIcon(
  'IconRecord',
  '0 0 24 24',
  <>
    <circle cx="12" cy="12" r="9.2" />
    <circle cx="12" cy="12" r="4.8" fill={RECORD_RED} stroke="none" />
  </>,
);

/** Record while recording: the ring with a red stop square (dock/Dock.jsx:274). */
export const IconRecordStop = createIcon(
  'IconRecordStop',
  '0 0 24 24',
  <>
    <circle cx="12" cy="12" r="9.2" />
    <rect x="8.4" y="8.4" width="7.2" height="7.2" rx="1.6" fill={RECORD_RED} stroke="none" />
  </>,
);

/** `RecordGlyph`: the ring and a slightly smaller red dot used in the gallery (dock/Gallery.jsx:77-80). */
export const IconRecordGlyph = createIcon(
  'IconRecordGlyph',
  '0 0 24 24',
  <>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="4.6" fill={RECORD_RED} stroke="none" />
  </>,
  { strokeLinecap: undefined, strokeLinejoin: undefined },
);

/** `ShyIcon`: a little face peeking over a wall (focus/ItemChrome.jsx:11-14). */
export const IconShy = createIcon(
  'IconShy',
  '0 0 24 24',
  <>
    <path d="M3 16h18M7 16a5 5 0 0 1 10 0M5.5 16v3M18.5 16v3" />
    <path d="M10 13.4v.01M14 13.4v.01" strokeWidth={2.6} />
  </>,
  { strokeWidth: 1.9 },
);

/** Archive box (items/ArchiveZone.jsx:13-16). */
export const IconArchive = createIcon(
  'IconArchive',
  '0 0 24 24',
  <>
    <rect x="3" y="4" width="18" height="5" rx="1.5" />
    <path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4" />
  </>,
);

/** Pin, on a pinned card (board/Board.jsx:355). */
export const IconPin = createIcon('IconPin', '0 0 24 24', <path d="M12 17v5M9 10.8V4h6v6.8l3 3.2H6z" />, {
  strokeWidth: 2,
});

/** Paperclip, for linked files on a sticky (items/Sticky.jsx:160). */
export const IconAttachment = createIcon(
  'IconAttachment',
  '0 0 24 24',
  <path d="m21.4 11-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2L10.3 17a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8" />,
  { strokeWidth: 2.4, strokeLinejoin: undefined },
);

/** Open a link: an arrow out of a box (items/Sticky.jsx:314). */
export const IconExternalLink = createIcon(
  'IconExternalLink',
  '0 0 24 24',
  <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  { strokeWidth: 2.4 },
);

/** Pop out: the same idea with a shorter arrow (record/recorder.js:424). */
export const IconPopOut = createIcon(
  'IconPopOut',
  '0 0 24 24',
  <path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  { strokeWidth: 2 },
);

/** Take out of the tabs: a diagonal arrow (lab/LabLayers.jsx:505). */
export const IconTakeOut = createIcon('IconTakeOut', '0 0 24 24', <path d="M7 17L17 7M9 7h8v8" />, {
  strokeWidth: 2.4,
});

/** Resize corner grip on panels and cards (focus/ItemPanel.jsx:168, widgets/WidgetFrame.jsx:322, web/WebWindow.jsx:234). */
export const IconResizeGrip = createIcon('IconResizeGrip', '0 0 20 20', <path d="M16 8 L8 16 M16 12 L12 16" />, {
  strokeWidth: 1.6,
  strokeLinejoin: undefined,
});

/** Resize corner grip on sections, with a third stroke (items/ZoneHandles.jsx:90). */
export const IconResizeGripZone = createIcon(
  'IconResizeGripZone',
  '0 0 20 20',
  <path d="M17 6 L6 17 M17 10.5 L10.5 17 M17 15 L15 17" />,
  { strokeWidth: 1.6, strokeLinejoin: undefined },
);

/** Drag grip: three rows of two dots (focus/TimerPanel.jsx:338-340). */
export const IconGripDots = createIcon(
  'IconGripDots',
  '0 0 12 12',
  <>{[2, 6, 10].map((y) => [3, 9].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.1" />))}</>,
  { fill: 'currentColor', stroke: 'none' },
);

/** Link: two chain links (lab/labState.js:219, `LINK_D`). */
export const IconLink = createIcon(
  'IconLink',
  '0 0 24 24',
  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />,
  { strokeWidth: 2 },
);

/** Broken link, shown on connected cards while the command key is down (lab/labState.js:222, `LINK_OFF_D`). */
export const IconLinkOff = createIcon(
  'IconLinkOff',
  '0 0 24 24',
  <path d="M9 17H7A5 5 0 0 1 7 7M15 7h2a5 5 0 0 1 4 5M8 12h3M2 2l20 20" />,
  { strokeWidth: 2 },
);

/** Unlink: two half links with a slash (overlays/OnDemand.jsx:290, lab/LabLayers.jsx:614). */
export const IconUnlink = createIcon(
  'IconUnlink',
  '0 0 24 24',
  <path d="M9 7H7a5 5 0 0 0 0 10h2M15 7h2a5 5 0 0 1 4 8M8 12h3M3 3l18 18" />,
  { strokeWidth: 2 },
);

/** `JodyMark`: Jody's cursor arrow as a solid 16 px mark (items/Sticky.jsx:11-15). */
export const IconJodyMark = createIcon(
  'IconJodyMark',
  '0 0 16 16',
  <path d="M3 2.2 L3 13 L6 10.2 L8.1 14.4 L10 13.5 L8 9.4 L12.2 9.4 Z" />,
  { fill: 'currentColor', stroke: 'none' },
);
