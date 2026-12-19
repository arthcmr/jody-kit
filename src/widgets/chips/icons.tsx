import { createIcon } from '../../icons/createIcon';

/** Back to the top bar: a window with an arrow into its bar. */
export const IconDockToBar = createIcon(
  'IconDockToBar',
  '0 0 24 24',
  <>
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <path d="M3 9h18M12 13v5M9.5 15.5 12 13l2.5 2.5" />
  </>,
  { strokeWidth: 2 },
);

/** Put it on the board: a square with an arrow leaving it. */
export const IconPinOut = createIcon(
  'IconPinOut',
  '0 0 24 24',
  <>
    <rect x="3" y="8" width="13" height="13" rx="3" />
    <path d="M14 3h7v7M21 3l-8 8" />
  </>,
  { strokeWidth: 2 },
);

/** The timer card's icon. */
export const IconClockCard = createIcon(
  'IconClockCard',
  '0 0 24 24',
  <>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 2M9.5 2.5h5" />
  </>,
  { strokeWidth: 2 },
);
