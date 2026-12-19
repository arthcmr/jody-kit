import { useCallback, useState, type KeyboardEvent } from 'react';

export interface ChartNav {
  /** Index of the hovered or keyboard-selected position, or null. */
  active: number | null;
  /** The last change came from the keyboard (the chart then announces it). */
  byKeyboard: boolean;
  /** Set from the pointer. */
  hover: (i: number | null) => void;
  /** Props for the focus stop that sits over the plot. */
  focusProps: {
    tabIndex: 0;
    onKeyDown: (e: KeyboardEvent) => void;
    onFocus: () => void;
    onBlur: () => void;
  };
}

/**
 * Hover and keyboard selection over `count` positions. Arrow keys (Right and Down go forward, Left and Up go back), Home and
 * End move; Escape hides the tooltip. Focus selects the first position. One tab stop per chart, not one per point.
 */
export function useChartNav(count: number): ChartNav {
  const [active, setActive] = useState<number | null>(null);
  const [byKeyboard, setByKeyboard] = useState(false);
  const hover = useCallback((i: number | null) => {
    setByKeyboard(false);
    setActive(i);
  }, []);
  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (count <= 0) return;
      const cur = active ?? -1;
      let next: number | null = null;
      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
          next = Math.min(count - 1, cur + 1);
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
          next = Math.max(0, cur < 0 ? 0 : cur - 1);
          break;
        case 'Home':
          next = 0;
          break;
        case 'End':
          next = count - 1;
          break;
        case 'Escape':
          if (active === null) return;
          e.preventDefault();
          e.stopPropagation();
          setActive(null);
          return;
        default:
          return;
      }
      e.preventDefault();
      setByKeyboard(true);
      setActive(next);
    },
    [active, count],
  );
  const onFocus = useCallback(() => {
    setByKeyboard(true);
    setActive((a) => a ?? 0);
  }, []);
  const onBlur = useCallback(() => {
    setByKeyboard(false);
    setActive(null);
  }, []);
  return {
    active: active !== null && active < count ? active : null,
    byKeyboard,
    hover,
    focusProps: { tabIndex: 0, onKeyDown, onFocus, onBlur },
  };
}
