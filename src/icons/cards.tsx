// Media, timer, recorder and card-chrome icons. Source paths are jody-app extension/src/newtab/... unless noted.
import { forwardRef } from 'react';
import { createIcon, type IconComponent, type IconProps } from './createIcon';

/** Pause: two bars (focus/TopBar.jsx:408-411, focus/TimerPanel.jsx:99-102). */
export const IconPause = createIcon(
  'IconPause',
  '0 0 24 24',
  <>
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </>,
  { fill: 'currentColor', stroke: 'none' },
);

/** Play: a rounded solid triangle (focus/TopBar.jsx:415). */
export const IconPlay = createIcon(
  'IconPlay',
  '0 0 24 24',
  <path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l11.4-7.2a1 1 0 0 0 0-1.72L8.5 3.94A1 1 0 0 0 7 4.8Z" />,
  { fill: 'currentColor', stroke: 'none' },
);

/** Play, outlined triangle with round joins (focus/TimerPanel.jsx:105-107). */
export const IconPlayOutline = createIcon('IconPlayOutline', '0 0 24 24', <path d="M7 4.5v15l12-7.5z" />, {
  strokeWidth: 2.2,
  strokeLinecap: undefined,
});

/** Play, flat solid triangle (record/recorder.js:422). */
export const IconPlayFlat = createIcon('IconPlayFlat', '0 0 24 24', <path d="M7 4.8v14.4l12-7.2z" />, {
  fill: 'currentColor',
  stroke: 'none',
});

/** Stop: a rounded square (record/recorder.js:423). */
export const IconStop = createIcon('IconStop', '0 0 24 24', <rect x="6" y="6" width="12" height="12" rx="2.5" />, {
  fill: 'currentColor',
  stroke: 'none',
});

/** Flag (record/recorder.js:420). */
export const IconFlag = createIcon('IconFlag', '0 0 24 24', <path d="M4 22V4M4 4h13l-2 4 2 4H4" />, { strokeWidth: 2 });

/** Microphone (content/index.js:12). */
export const IconMic = createIcon(
  'IconMic',
  '0 0 24 24',
  <>
    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
    <path d="M12 19v3" />
  </>,
  { strokeWidth: 2.2 },
);

/** Three dots in a row, a "more" menu (content/index.js:13). */
export const IconDots = createIcon(
  'IconDots',
  '0 0 24 24',
  <>
    <circle cx="5" cy="12" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="19" cy="12" r="1.8" />
  </>,
  { fill: 'currentColor', stroke: 'none' },
);

/** Copy: a square over a corner (lab/dialpanel.js:128, drawn on a 16 px grid). */
export const IconCopy = createIcon(
  'IconCopy',
  '0 0 16 16',
  <>
    <rect x="5" y="5" width="8" height="8" rx="2" />
    <path d="M3 10V4a1 1 0 0 1 1-1h6" />
  </>,
  { strokeWidth: 1.5 },
);

/** Reset arrow on a 16 px grid (lab/dialpanel.js:129). */
export const IconResetSmall = createIcon(
  'IconResetSmall',
  '0 0 16 16',
  <>
    <path d="M3 8a5 5 0 1 0 1.5-3.5" />
    <path d="M3 3v2.5h2.5" />
  </>,
  { strokeWidth: 1.5 },
);

/** The command key symbol as a stroke, `CMD` in design/linkHint.js:7. */
export const IconCommand = createIcon(
  'IconCommand',
  '0 0 24 24',
  <path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3" />,
  { strokeWidth: 2.2 },
);

/** The command key symbol as a solid glyph from Figma, 33 by 33 (cursors/cmdIcon.js, `CMD_D`). */
export const IconCommandKey = createIcon(
  'IconCommandKey',
  '0 0 33 33',
  <path d="M8.93763 28.8751C7.60846 28.8751 6.47638 28.4076 5.54138 27.4726C4.60638 26.5376 4.1343 25.401 4.12513 24.0626C4.11596 22.7243 4.58805 21.5922 5.54138 20.6664C6.49471 19.7405 7.6268 19.2685 8.93763 19.2501H11.0001V13.7501H8.93763C7.60846 13.7501 6.47638 13.2826 5.54138 12.3476C4.60638 11.4126 4.1343 10.276 4.12513 8.93763C4.11596 7.5993 4.58805 6.46263 5.54138 5.52763C6.49471 4.59263 7.6268 4.12513 8.93763 4.12513C10.2485 4.12513 11.3851 4.59263 12.3476 5.52763C13.3101 6.46263 13.7776 7.5993 13.7501 8.93763V11.0001H19.2501V8.93763C19.2501 7.60847 19.7222 6.4718 20.6664 5.52763C21.6105 4.58347 22.7426 4.11597 24.0626 4.12513C25.3826 4.1343 26.5193 4.6018 27.4726 5.52763C28.426 6.45347 28.8935 7.59013 28.8751 8.93763C28.8568 10.2851 28.3893 11.4218 27.4726 12.3476C26.556 13.2735 25.4193 13.741 24.0626 13.7501H22.0001V19.2501H24.0626C25.3918 19.2501 26.5285 19.7222 27.4726 20.6664C28.4168 21.6105 28.8843 22.7426 28.8751 24.0626C28.866 25.3826 28.3985 26.5193 27.4726 27.4726C26.5468 28.426 25.4101 28.8935 24.0626 28.8751C22.7151 28.8568 21.583 28.3893 20.6664 27.4726C19.7497 26.556 19.2776 25.4193 19.2501 24.0626V22.0001H13.7501V24.0626C13.7501 25.3918 13.278 26.5285 12.3339 27.4726C11.3897 28.4168 10.2576 28.8843 8.93763 28.8751ZM8.93763 26.1251C9.51513 26.1251 10.001 25.9235 10.3951 25.5201C10.7893 25.1168 10.991 24.631 11.0001 24.0626V22.0001H8.93763C8.36013 22.0001 7.8743 22.2018 7.48013 22.6051C7.08596 23.0085 6.8843 23.4943 6.87513 24.0626C6.86596 24.631 7.06763 25.1168 7.48013 25.5201C7.89263 25.9235 8.37846 26.1251 8.93763 26.1251ZM24.0626 26.1251C24.6401 26.1251 25.126 25.9235 25.5201 25.5201C25.9143 25.1168 26.116 24.631 26.1251 24.0626C26.1343 23.4943 25.9326 23.0085 25.5201 22.6051C25.1076 22.2018 24.6218 22.0001 24.0626 22.0001H22.0001V24.0626C22.0001 24.6401 22.2018 25.126 22.6051 25.5201C23.0085 25.9143 23.4943 26.116 24.0626 26.1251ZM13.7501 19.2501H19.2501V13.7501H13.7501V19.2501ZM8.93763 11.0001H11.0001V8.93763C11.0001 8.3693 10.7985 7.88347 10.3951 7.48013C9.9918 7.0768 9.50596 6.87513 8.93763 6.87513C8.3693 6.87513 7.88346 7.0768 7.48013 7.48013C7.0768 7.88347 6.87513 8.3693 6.87513 8.93763C6.87513 9.50597 7.0768 9.9918 7.48013 10.3951C7.88346 10.7985 8.3693 11.0001 8.93763 11.0001ZM22.0001 11.0001H24.0626C24.6401 11.0001 25.126 10.7985 25.5201 10.3951C25.9143 9.9918 26.116 9.50597 26.1251 8.93763C26.1343 8.3693 25.9326 7.88347 25.5201 7.48013C25.1076 7.0768 24.6218 6.87513 24.0626 6.87513C23.5035 6.87513 23.0176 7.0768 22.6051 7.48013C22.1926 7.88347 21.991 8.3693 22.0001 8.93763V11.0001Z" />,
  { fill: 'currentColor', stroke: 'none' },
);

// ---- seven-segment digits, like a kitchen timer (focus/TimerPanel.jsx:13-32) ----
const SEG: Record<string, string> = {
  0: 'abcdef',
  1: 'bc',
  2: 'abdeg',
  3: 'abcdg',
  4: 'bcfg',
  5: 'acdfg',
  6: 'acdefg',
  7: 'abc',
  8: 'abcdefg',
  9: 'abcdfg',
};
const SEG_PATHS: Record<string, string> = {
  a: 'M8 3h24l-4 5H12z',
  b: 'M33 4l-4 5v22l4 3z',
  c: 'M33 38l-4 3v22l4 5z',
  d: 'M8 69h24l-4-5H12z',
  e: 'M7 38l4 3v22l-4 5z',
  f: 'M7 4l4 5v22l-4 3z',
  g: 'M10 36l3-3h14l3 3-3 3H13z',
};

/** One seven-segment digit per value (`blank` lights nothing); unlit segments stay at 9% opacity. */
export const SEVEN_SEGMENT_DIGITS: Record<string, IconComponent> = Object.fromEntries(
  [...Object.keys(SEG), 'blank'].map((n) => [
    n,
    createIcon(
      `SevenSegmentDigit${n === 'blank' ? 'Blank' : n}`,
      '0 0 40 72',
      Object.entries(SEG_PATHS).map(([k, d]) => <path key={k} d={d} opacity={(SEG[n] ?? '').includes(k) ? 1 : 0.09} />),
      { fill: 'currentColor', stroke: 'none' },
    ),
  ]),
);

/** Props for {@link SevenSegmentDigit}. */
export interface SevenSegmentDigitProps extends IconProps {
  /** The digit to light, 0 to 9. Anything else shows all segments dim. */
  digit: number | string;
}

/** A single lit digit, drawn as in jody-app's focus timer. `size` is the height; the width follows the 40:72 box. */
export const SevenSegmentDigit = forwardRef<SVGSVGElement, SevenSegmentDigitProps>(function SevenSegmentDigit(
  { digit, size = 64, ...rest },
  ref,
) {
  const key = String(digit);
  const D = SEVEN_SEGMENT_DIGITS[key in SEG ? key : 'blank']!;
  return (
    <D ref={ref} size={size} width={typeof size === 'number' ? Math.round((size * 40) / 72) : undefined} {...rest} />
  );
});
