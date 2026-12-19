import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { RAINBOW_GRADIENT, STICKY_COLORS, STICKY_ORDER, isHex } from '../tokens';
import { cx } from '../internal/cx';
import { ColorSwatches } from './ColorSwatches';
import { CustomColor } from './CustomColor';
import type { SwatchColor } from './ColorSwatches';
import { stickySwatches } from './swatchPalettes';

/** Details passed to `onPick`. */
export interface ColorPickMeta {
  /** True while the color is still changing (dragging). The last, non-live call is the final one. */
  live: boolean;
}

export interface ColorPickerProps {
  /** Palette key or `#rrggbb` of the chosen color; null when mixed or none. */
  value?: string | null;
  /** Called with a palette key or `#RRGGBB`. */
  onPick?: (color: string, meta: ColorPickMeta) => void;
  /** Called once before a live change starts (take the undo snapshot here). */
  onStart?: () => void;
  /** Called after a palette color was picked, so the host can close the grid. */
  onDone?: () => void;
  /** The palette. Default: the ten sticky colors, six then four. */
  colors?: SwatchColor[];
  /** Where the custom panel opens: beside the grid (flips when there is no room) or `below` it. */
  placement?: 'side' | 'below';
  /** Color of the gap around the selected swatch ring. Default: the panel color. */
  ringOffset?: string;
  /** Visible strings. */
  labels?: { colors?: string; custom?: string };
  /** Classes for the wrapper. */
  className?: string;
}

/**
 * Port of overlays/ColorPicker.jsx: the color grid (six swatches, then four, then a rainbow "custom" swatch) and the custom
 * color panel (eyedropper, hex field, hue bar, saturation and brightness square). Dragging changes the color live.
 */
export function ColorPicker({
  value = null,
  onPick,
  onStart,
  onDone,
  colors,
  placement = 'side',
  ringOffset,
  labels,
  className,
}: ColorPickerProps) {
  const L = { colors: 'Colors', custom: 'Custom color', ...labels };
  const palette = colors ?? stickySwatches();
  const [custom, setCustom] = useState(false);
  const [flip, setFlip] = useState(false);
  const popRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!custom || placement !== 'side') return setFlip(false);
    const r = popRef.current?.getBoundingClientRect();
    if (r && r.right > window.innerWidth - 8) setFlip(true);
  }, [custom, placement]);
  const mine = isHex(value);
  const fallback = (value && (STICKY_COLORS as Record<string, { bg: string }>)[value]?.bg) || STICKY_COLORS.butter.bg;
  const panel = (
    <CustomColor
      value={mine ? (value as string) : fallback}
      onStart={onStart}
      onChange={(c, live) => onPick?.(c, { live })}
      onClose={() => setCustom(false)}
      labels={{ root: L.custom }}
    />
  );
  return (
    <div className={cx('jk-colorgrid', className)} data-jk="color-picker" data-pop="">
      <ColorSwatches
        colors={palette}
        value={mine ? null : value}
        columns={6}
        label={L.colors}
        activation="manual"
        ringOffset={ringOffset}
        onChange={(k) => {
          onPick?.(k, { live: false });
          onDone?.();
        }}
        trailing={
          <button
            type="button"
            data-jk-part="swatch"
            data-size="md"
            data-on={mine || custom}
            aria-label={L.custom}
            title={L.custom}
            aria-expanded={custom}
            aria-haspopup="dialog"
            className="jk-swatch"
            style={{ '--jk-swatch-bg': RAINBOW_GRADIENT, '--jk-swatch-edge': 'transparent' } as CSSProperties}
            onClick={() => setCustom((o) => !o)}
          >
            {mine && <span className="jk-swatch-dot" style={{ background: value as string }} />}
          </button>
        }
      />
      {custom &&
        (placement === 'below' ? (
          <div className="jk-colorgrid-inline">{panel}</div>
        ) : (
          <div
            ref={popRef}
            className={cx('absolute top-[-11px] z-10', flip ? 'right-[calc(100%+14px)]' : 'left-[calc(100%+14px)]')}
          >
            {panel}
          </div>
        ))}
    </div>
  );
}

/** Alias of {@link ColorPicker}, named as in jody-app. */
export const ColorGrid = ColorPicker;
export type ColorGridProps = ColorPickerProps;

/** The picker order of the sticky palette keys, for hosts that build their own grid. */
export const COLOR_GRID_ORDER = STICKY_ORDER;
