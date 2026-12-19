import { useLayoutEffect, useRef } from 'react';
import type { BoardRuntime } from '../react/runtime';
import { createOverlay, type OverlayOptions } from './overlay';
import { useHandlesRuntime } from './context';

export interface HandlesOverlayProps extends OverlayOptions {
  /** The board runtime. Default: the board's context (`useBoardRuntime`), then HandlesRuntimeProvider. */
  runtime?: BoardRuntime;
}

/**
 * The handles and cursors layer of a board: hover corner curves and edge lines, the selected ring, the press squeeze,
 * seams, join / dock / drop / nest previews, guides, the marquee and the custom cursors. Mount it as a child of <Board>.
 * Drawing is imperative (`createOverlay`): React renders this host once and never per frame.
 */
export function HandlesOverlay({ runtime, cursor, holdFromState, reducedMotion, holdMode }: HandlesOverlayProps) {
  const fromCtx = useHandlesRuntime();
  const rt = runtime ?? fromCtx;
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!rt || !el) return;
    const h = createOverlay(rt, el, { cursor, holdFromState, reducedMotion, holdMode });
    return () => h.dispose();
  }, [rt, cursor, holdFromState, reducedMotion, holdMode]);
  return <div ref={ref} data-jk="handles-host" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />;
}

export default HandlesOverlay;
