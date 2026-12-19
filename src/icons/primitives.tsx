// The small icons every kit primitive needs, drawn inline so primitives never import lucide.
import { createIcon } from './createIcon';

/** Close. Geometry as lucide's X (no inline close exists in jody-app: its buttons use lucide X at stroke 2). */
export const IconX = createIcon('IconX', '0 0 24 24', <path d="M18 6 6 18M6 6l12 12" />, { strokeWidth: 2 });

/** Chevron down. Path from items/Sticky.jsx:261 (fold arrow), stroke normalised to 2. */
export const IconChevronDown = createIcon('IconChevronDown', '0 0 24 24', <path d="m6 9 6 6 6-6" />, {
  strokeWidth: 2,
});

/** Chevron up. Path from lab/LabLayers.jsx:624 and cursors/TestCard.jsx:245 ("M6 15l6-6 6 6"), stroke normalised to 2. */
export const IconChevronUp = createIcon('IconChevronUp', '0 0 24 24', <path d="M6 15l6-6 6 6" />, { strokeWidth: 2 });

/** Chevron left. Mirror of the chevron down turned a quarter (no inline left chevron in jody-app; geometry as lucide). */
export const IconChevronLeft = createIcon('IconChevronLeft', '0 0 24 24', <path d="m15 18-6-6 6-6" />, {
  strokeWidth: 2,
});

/** Chevron right. As {@link IconChevronLeft}, mirrored. */
export const IconChevronRight = createIcon('IconChevronRight', '0 0 24 24', <path d="m9 18 6-6-6-6" />, {
  strokeWidth: 2,
});

/** Search (magnifier). Geometry as lucide's Search; jody-app's gallery uses lucide (dock/Gallery.jsx:4). */
export const IconSearch = createIcon(
  'IconSearch',
  '0 0 24 24',
  <>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </>,
  { strokeWidth: 2 },
);

/** Check mark. Path from items/Sticky.jsx:221 ("M5 12l5 5 9-10"). */
export const IconCheck = createIcon('IconCheck', '0 0 24 24', <path d="M5 12l5 5 9-10" />, { strokeWidth: 2.4 });

/** Plus. Path from dock/Dock.jsx:199 and items/Sticky.jsx:281 ("M12 5v14M5 12h14"). */
export const IconPlus = createIcon('IconPlus', '0 0 24 24', <path d="M12 5v14M5 12h14" />);
