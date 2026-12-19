import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { Pipette } from 'lucide-react';
import { STICKY_COLORS } from '../tokens';
import { clamp } from './rangeMath';
import { hexToHsv, hsvToHex, readHex, type Hsv } from './colorMath';

interface EyeDropperLike {
  open: () => Promise<{ sRGBHex: string }>;
}

export interface CustomColorProps {
  /** Current color as `#rrggbb`. */
  value: string;
  /** Called with the new `#RRGGBB` and `live` (true while dragging or typing arrow keys, false for a typed hex or eyedropper pick). */
  onChange: (hex: string, live: boolean) => void;
  /** Called once before the first change (take the undo snapshot here). */
  onStart?: () => void;
  /** Called when Escape is pressed. */
  onClose?: () => void;
  /** Visible strings. */
  labels?: { root?: string; hex?: string; hue?: string; square?: string; eyedropper?: string };
  /** Classes for the panel. */
  className?: string;
}

/**
 * The custom color panel from overlays/ColorPicker.jsx: eyedropper (when the browser has EyeDropper), a hex field, a hue bar
 * and a saturation and brightness square. The bar and the square also work with the arrow keys.
 */
export function CustomColor({ value, onChange, onStart, onClose, labels, className }: CustomColorProps) {
  const L = {
    root: 'Custom color',
    hex: 'Hex color',
    hue: 'Hue',
    square: 'Saturation and brightness',
    eyedropper: 'Pick a color from the screen',
    ...labels,
  };
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(readHex(value) ?? STICKY_COLORS.violet.bg));
  const hex = hsvToHex(hsv);
  const [text, setText] = useState(hex);
  const [bad, setBad] = useState(false);
  const started = useRef(false);
  const sqRef = useRef<HTMLDivElement | null>(null);
  const hueRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => setText(hex), [hex]);
  useEffect(() => {
    if (!onClose) return;
    const k = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);

  const begin = () => {
    if (!started.current) onStart?.();
    started.current = true;
  };
  const set = (next: Hsv, live = true) => {
    begin();
    setHsv(next);
    onChange(hsvToHex(next), live);
  };
  const drag = (ref: { current: HTMLElement | null }, read: (x: number, y: number) => void) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      e.currentTarget.focus();
      const r = ref.current!.getBoundingClientRect();
      read(clamp((e.clientX - r.left) / (r.width || 1), 0, 1), clamp((e.clientY - r.top) / (r.height || 1), 0, 1));
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) return;
      const r = ref.current!.getBoundingClientRect();
      read(clamp((e.clientX - r.left) / (r.width || 1), 0, 1), clamp((e.clientY - r.top) / (r.height || 1), 0, 1));
    },
  });
  const pickScreen = async () => {
    try {
      const Ctor = (window as unknown as { EyeDropper: new () => EyeDropperLike }).EyeDropper;
      const { sRGBHex } = await new Ctor().open();
      const h = readHex(sRGBHex);
      if (h) set(hexToHsv(h), false);
    } catch {
      /* closed with Escape */
    }
  };
  const hueKeys = (e: KeyboardEvent<HTMLElement>) => {
    const d = e.shiftKey ? 10 : 1;
    const to = (h: number) => (e.preventDefault(), set({ ...hsv, h: clamp(h, 0, 359.9) }));
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') to(hsv.h + d);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') to(hsv.h - d);
    else if (e.key === 'Home') to(0);
    else if (e.key === 'End') to(359.9);
  };
  const sqKeys = (e: KeyboardEvent<HTMLElement>) => {
    const d = e.shiftKey ? 0.1 : 0.01;
    const to = (s: number, v: number) => (e.preventDefault(), set({ ...hsv, s: clamp(s, 0, 1), v: clamp(v, 0, 1) }));
    if (e.key === 'ArrowRight') to(hsv.s + d, hsv.v);
    else if (e.key === 'ArrowLeft') to(hsv.s - d, hsv.v);
    else if (e.key === 'ArrowUp') to(hsv.s, hsv.v + d);
    else if (e.key === 'ArrowDown') to(hsv.s, hsv.v - d);
  };
  const hue = hsvToHex({ h: hsv.h, s: 1, v: 1 });
  const hasEye = typeof window !== 'undefined' && 'EyeDropper' in window;
  return (
    <div
      role="group"
      aria-label={L.root}
      data-jk="custom-color"
      className={className ? `jk-cc ${className}` : 'jk-cc'}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="jk-cc-top">
        {hasEye ? (
          <button
            type="button"
            className="jk-cc-tool"
            onClick={pickScreen}
            aria-label={L.eyedropper}
            title={L.eyedropper}
          >
            <Pipette size={18} />
          </button>
        ) : (
          <span className="jk-cc-preview" style={{ background: hex }} aria-hidden="true" />
        )}
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setBad(false);
          }}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
          onBlur={() => {
            const h = readHex(text);
            if (h && h !== hex) set(hexToHsv(h), false);
            else {
              setBad(!!text.trim() && !h);
              setText(hex);
            }
          }}
          spellCheck={false}
          autoComplete="off"
          aria-label={L.hex}
          aria-invalid={bad || undefined}
          className="jk-cc-hex"
        />
      </div>
      <div
        ref={hueRef}
        {...drag(hueRef, (x) => set({ ...hsv, h: Math.min(359.9, x * 360) }))}
        onKeyDown={hueKeys}
        className="jk-cc-hue"
        role="slider"
        tabIndex={0}
        aria-label={L.hue}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
      >
        <span className="jk-cc-hue-thumb" style={{ left: `${(hsv.h / 360) * 100}%`, background: hue }} />
      </div>
      <div
        ref={sqRef}
        {...drag(sqRef, (x, y) => set({ ...hsv, s: x, v: 1 - y }))}
        onKeyDown={sqKeys}
        className="jk-cc-sq"
        data-hue=""
        style={{ '--jk-hue': hue } as CSSProperties}
        role="slider"
        tabIndex={0}
        aria-label={L.square}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.s * 100)}
        aria-valuetext={`Saturation ${Math.round(hsv.s * 100)} percent, brightness ${Math.round(hsv.v * 100)} percent`}
      >
        <span
          className="jk-cc-sq-thumb"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }}
        />
      </div>
    </div>
  );
}
