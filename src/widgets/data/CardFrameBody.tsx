import { forwardRef, useCallback, useEffect, useRef, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../internal/cx';
import { useMergedRefs } from '../../internal/mergeRefs';
import { CARD_FRAME_LOOK, useCardFrame, type CardFrameState } from './cardFrameContext';
import { CardFrameStateView, type CardFrameStateViewProps } from './CardFrameStates';

/** `rows` pads rows inside (the widget look), `card` pads the whole body, `none` leaves it to the content. */
export type CardFrameBodyPad = 'rows' | 'card' | 'none';

export interface CardFrameBodyProps extends HTMLAttributes<HTMLDivElement>, Omit<CardFrameStateViewProps, 'state'> {
  /** Built-in state. `ready` (default) shows the children. */
  state?: CardFrameState;
  /** Padding. Default `rows`. The `tile` variant pads its body itself and ignores this. */
  pad?: CardFrameBodyPad;
  /** False keeps the content still (`overflow: hidden`, no `data-scroll`, not focusable), for example a `tile` card
   * that scrolls only while it is selected. Default true. */
  scroll?: boolean;
  /** Fades the bottom edge while there is more to scroll (with `html[data-fade='on']`). Default true. */
  fade?: boolean;
  /** The content. */
  children?: ReactNode;
}

/** True when a scroller has more below (design/fade.js:15-16). */
export const hasMoreBelow = (el: HTMLElement): boolean =>
  el.clientHeight > 48 && el.scrollHeight - el.clientHeight - el.scrollTop > 2;

/** The scrolling body (WidgetFrame.jsx:300-302). Renders nothing while the frame is folded. */
export const CardFrameBody = forwardRef<HTMLDivElement, CardFrameBodyProps>(function CardFrameBody(
  {
    state = 'ready',
    pad = 'rows',
    scroll = true,
    fade = true,
    labels,
    onRetry,
    onConnect,
    connectAction,
    connecting,
    detail,
    skeleton,
    className,
    children,
    onScroll,
    ...rest
  },
  ref,
) {
  const { variant, folded } = useCardFrame();
  const own = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(ref, own);
  const check = useCallback(() => {
    const el = own.current;
    if (!el || !fade) return;
    const more = hasMoreBelow(el);
    if (more !== el.hasAttribute('data-more')) {
      if (more) el.setAttribute('data-more', '');
      else el.removeAttribute('data-more');
    }
  }, [fade]);
  useEffect(() => {
    const el = own.current;
    if (!el || !fade) return;
    check();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [check, fade, state, folded]);
  if (folded) return null;
  const look = CARD_FRAME_LOOK[variant];
  return (
    <div
      ref={merged}
      data-jk-part="body"
      data-scroll={scroll ? '' : undefined}
      data-pad={look.bodyPad ? look.bodyPad.attr : pad === 'rows' ? 'rows' : pad === 'card' ? 'x y' : undefined}
      data-fade={fade ? '' : undefined}
      data-state={state}
      aria-busy={state === 'loading' || undefined}
      // a scrolling region must take keyboard focus (axe scrollable-region-focusable)
      tabIndex={rest.tabIndex ?? (scroll ? 0 : undefined)}
      onScroll={(e) => {
        check();
        onScroll?.(e);
      }}
      className={cx(
        'min-h-0 flex-1',
        scroll ? look.scroll : 'overflow-hidden',
        look.round,
        look.bodyPad ? look.bodyPad.cls : pad === 'card' && 'px-4 py-3',
        className,
      )}
      {...rest}
    >
      {state === 'ready' ? (
        children
      ) : (
        <CardFrameStateView
          state={state}
          labels={labels}
          onRetry={onRetry}
          onConnect={onConnect}
          connectAction={connectAction}
          connecting={connecting}
          detail={detail}
          skeleton={skeleton}
        />
      )}
    </div>
  );
});

export interface CardFrameFooterProps extends HTMLAttributes<HTMLDivElement> {
  /** Footer content. */
  children?: ReactNode;
}

/** A bar under the body, divided by a hairline. Hidden while the frame is folded. */
export const CardFrameFooter = forwardRef<HTMLDivElement, CardFrameFooterProps>(function CardFrameFooter(
  { className, children, ...rest },
  ref,
) {
  const { folded } = useCardFrame();
  if (folded) return null;
  return (
    <div
      ref={ref}
      data-jk-part="footer"
      data-pad="x"
      className={cx('flex shrink-0 items-center gap-2 border-t border-[color:var(--pline)] px-4 py-2.5', className)}
      {...rest}
    >
      {children}
    </div>
  );
});
