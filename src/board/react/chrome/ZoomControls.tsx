// Zoom controls (jody-app focus/TopBar.jsx zoom bar, D-36, D-37): minus, the zoom as shown (40% to 150%), plus, and fit.
// The percentage goes to 100%. Steps of 1.2 around the middle of the board, as the app's buttons.
import { forwardRef } from 'react';
import { cx } from '../../../internal/cx';
import { useCamera, useController } from '../context';
import { KEYS_OFF, chromeZ } from './isolate';
import { chromeLabels, type ChromeLabels } from './labels';
import { hintFor } from '../keymap';

export interface ZoomControlsProps {
  /** Zoom factor per step (default 1.2, as jody-app's buttons). */
  step?: number;
  /** Show the fit button (default true). */
  fit?: boolean;
  /** Visible strings. */
  labels?: Partial<ChromeLabels>;
  className?: string;
}

const FIT_D = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5';
const btn =
  'jk-zoom-btn grid h-[38px] w-[38px] place-items-center rounded-[10px] text-[18px] text-ink hover:bg-[color:var(--panel2)] focus-ring disabled:opacity-40';

/** Zoom out, the zoom as shown (click: 100%), zoom in, zoom to fit. Mount it as a child of <Board>. */
export const ZoomControls = forwardRef<HTMLDivElement, ZoomControlsProps>(function ZoomControls(
  { step = 1.2, fit = true, labels: labelsIn, className },
  ref,
) {
  const c = useController();
  const rt = c.rt;
  const L = chromeLabels(labelsIn);
  const cam = useCamera();
  const s = c.opts().settings;
  const km = c.opts().keymap;
  const pct = rt.camera.label();
  const tip = (label: string, action: string) => {
    const h = hintFor(action, km);
    return h ? `${label} (${h})` : label;
  };
  return (
    <div
      ref={ref}
      {...KEYS_OFF}
      role="toolbar"
      aria-label={L.zoom}
      data-jk="zoom-controls"
      className={cx('jk-zoom jk-panel absolute bottom-4 right-4 flex items-center rounded-[14px] p-[3px]', className)}
      style={{ zIndex: chromeZ('--z-chrome-panel') }}
    >
      <button
        type="button"
        className={btn}
        aria-label={L.zoomOut}
        title={tip(L.zoomOut, 'zoomOut')}
        disabled={cam.z <= s.minZoom + 1e-6}
        onClick={() => rt.camera.zoomBy(1 / step)}
      >
        <span aria-hidden>−</span>
      </button>
      <button
        type="button"
        data-jk-part="pct"
        className="jk-zoom-pct h-[38px] w-[50px] rounded-[9px] text-center text-[12.5px] tabular-nums text-[color:var(--mute)] hover:bg-[color:var(--panel2)] hover:text-ink focus-ring"
        aria-label={L.zoomAt(pct)}
        title={tip(L.zoom100, 'zoom100')}
        onClick={() => rt.camera.zoomTo(s.fullZoom)}
      >
        {pct}%
      </button>
      <button
        type="button"
        className={btn}
        aria-label={L.zoomIn}
        title={tip(L.zoomIn, 'zoomIn')}
        disabled={cam.z >= s.maxZoom - 1e-6}
        onClick={() => rt.camera.zoomBy(step)}
      >
        <span aria-hidden>+</span>
      </button>
      {fit && (
        <button
          type="button"
          className={btn}
          aria-label={L.zoomFit}
          title={tip(L.zoomFit, 'fit')}
          onClick={() => rt.camera.fit(undefined, { animate: true })}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d={FIT_D} />
          </svg>
        </button>
      )}
    </div>
  );
});
