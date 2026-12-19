import { useEffect } from 'react';
import { matchesQuery, TOUCH_QUERY } from './media';

// Reference count lives on <body> as a data attribute, so nested overlays do not unlock the page early and the kit
// keeps no module state.
const COUNT = 'jkScrollLocks';
const SAVED = 'jkScrollSaved';

export interface ScrollLockOptions {
  /** Lock only on touch layouts (mobile width or coarse pointer). Desktop keeps scrolling behind dialogs. Default true. */
  touchOnly?: boolean;
}

/** Locks page scroll (body and html overflow) while `active`. Reference counted across overlays. */
export function useScrollLock(active: boolean, { touchOnly = true }: ScrollLockOptions = {}): void {
  useEffect(() => {
    if (!active || typeof document === 'undefined') return;
    if (touchOnly && !matchesQuery(TOUCH_QUERY)) return;
    const body = document.body;
    const html = document.documentElement;
    const n = Number(body.dataset[COUNT] || 0);
    if (n === 0) {
      body.dataset[SAVED] = JSON.stringify([body.style.overflow, html.style.overflow]);
      body.style.overflow = 'hidden';
      html.style.overflow = 'hidden';
    }
    body.dataset[COUNT] = String(n + 1);
    return () => {
      const left = Number(body.dataset[COUNT] || 1) - 1;
      if (left > 0) {
        body.dataset[COUNT] = String(left);
        return;
      }
      delete body.dataset[COUNT];
      let saved: [string, string] = ['', ''];
      try {
        saved = JSON.parse(body.dataset[SAVED] || '["",""]') as [string, string];
      } catch {
        /* keep defaults */
      }
      delete body.dataset[SAVED];
      body.style.overflow = saved[0];
      html.style.overflow = saved[1];
    };
  }, [active, touchOnly]);
}
