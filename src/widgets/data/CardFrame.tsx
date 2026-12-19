import { forwardRef, useMemo, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../internal/cx';
import type { MenuEntry } from '../../overlays';
import {
  CARD_FRAME_LOOK,
  CardFrameContext,
  type CardFrameAttention,
  type CardFrameFoldLook,
  type CardFrameState,
  type CardFrameVariant,
} from './cardFrameContext';
import {
  CardFrameHeader,
  type CardFrameAction,
  type CardFrameHeaderLabels,
  type CardFrameSource,
} from './CardFrameHeader';
import { CardFrameTabs } from './CardFrameTabs';
import { CardFrameBody, CardFrameFooter, type CardFrameBodyPad } from './CardFrameBody';
import type { CardFrameStateLabels } from './CardFrameStates';
import { AttentionPill } from './AttentionPill';

export interface CardFrameProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** `card` (board card), `docked` (sidebar window), `flat` (sidebar section) or `tile` (board card with a large icon tile, subtitle and one action). Default `card`. */
  variant?: CardFrameVariant;
  /** Folded to its header or bar. */
  folded?: boolean;
  /** How it folds. Default `header`. */
  foldLook?: CardFrameFoldLook;
  /** Plays the pop-in (a card that was just made). */
  fresh?: boolean;
  /** Accessible name of the card. Defaults to `title`. */
  label?: string;
  /**
   * `watch` or `act` when something is off: a state rail and a faint tint from the attention tokens. Default `calm`,
   * which changes nothing. Works on every variant.
   */
  attention?: CardFrameAttention;
  /** Shorthand: the words for the attention level ("Watch", "Act"), drawn as a pill in the header so colour is not the only cue. */
  attentionLabel?: string;

  // ---- shorthand: with `title` set, the frame draws its own header and wraps children in a body ----
  /** Shorthand: title of the built-in header. Without it, compose `CardFrame.Header` and `CardFrame.Body`. */
  title?: string;
  /** Shorthand: header icon. */
  icon?: ReactNode;
  /** Shorthand: draw the icon on the accent tile. */
  iconTile?: boolean;
  /** Shorthand: one muted line under the title. */
  subtitle?: ReactNode;
  /** Shorthand: the one trailing action button. */
  action?: CardFrameAction;
  /** Shorthand: count after the title. */
  count?: ReactNode;
  /** Shorthand: source dot and name. */
  source?: CardFrameSource;
  /** Shorthand: refresh spinner. */
  busy?: boolean;
  /** Shorthand: header tooltip. */
  meta?: string;
  /** Shorthand: header controls before the menu. */
  actions?: ReactNode;
  /** Shorthand: menu entries. */
  menu?: MenuEntry[];
  /** Shorthand: rename handler (makes the title editable). */
  onRename?: (title: string) => void;
  /** Shorthand: fold chevron handler. */
  onToggleFold?: () => void;
  /** Shorthand: header strings. */
  headerLabels?: CardFrameHeaderLabels;
  /** Shorthand: body state. */
  state?: CardFrameState;
  /** Shorthand: body padding. */
  pad?: CardFrameBodyPad;
  /** Shorthand: state copy. */
  labels?: CardFrameStateLabels;
  /** Shorthand: retry handler for the error state. */
  onRetry?: () => void;
  /** Shorthand: connect handler for the connect state. */
  onConnect?: () => void;
  /** Shorthand: footer content. */
  footer?: ReactNode;
  /** Shorthand: a loading placeholder shaped like the content, instead of the four bars. */
  skeleton?: ReactNode;
  /** Content (body content in shorthand mode, else the parts). */
  children?: ReactNode;
}

/**
 * The one card shell (docs/01 A13): widgets, Links, connector cards and docked panels. Purely presentational: it has no
 * drag or resize code. The header is the natural drag region; its controls carry `data-jk-interactive`.
 * Compose `CardFrame.Header` (or `CardFrame.Tabs` inside it), `CardFrame.Body` and `CardFrame.Footer`, or pass `title`
 * for the shorthand.
 */
const CardFrameRoot = forwardRef<HTMLElement, CardFrameProps>(function CardFrame(
  {
    variant = 'card',
    folded = false,
    foldLook = 'header',
    fresh,
    label,
    attention = 'calm',
    attentionLabel,
    title,
    icon,
    iconTile,
    subtitle,
    action,
    count,
    source,
    busy,
    meta,
    actions,
    menu,
    onRename,
    onToggleFold,
    headerLabels,
    state,
    pad,
    labels,
    onRetry,
    onConnect,
    footer,
    skeleton,
    className,
    children,
    ...rest
  },
  ref,
) {
  const loud = attention === 'calm' ? undefined : attention;
  const fold: false | CardFrameFoldLook = folded ? foldLook : false;
  const ctx = useMemo(() => ({ variant, folded: fold }), [variant, fold]);
  const shorthand = title !== undefined;
  return (
    <CardFrameContext.Provider value={ctx}>
      <section
        ref={ref}
        data-jk="card-frame"
        data-variant={variant}
        data-folded={fold || undefined}
        data-attention={loud}
        data-card={variant === 'flat' ? undefined : 'card'}
        aria-label={label ?? title}
        aria-busy={busy || state === 'loading' || undefined}
        className={cx(CARD_FRAME_LOOK[variant].shell, !fold && 'h-full', fresh && 'anim-pop', className)}
        {...rest}
      >
        {shorthand ? (
          <>
            <CardFrameHeader
              title={title}
              icon={icon}
              iconTile={iconTile}
              subtitle={subtitle}
              action={action}
              count={count}
              source={source}
              busy={busy}
              meta={meta}
              actions={
                loud && attentionLabel ? (
                  <>
                    <AttentionPill level={loud}>{attentionLabel}</AttentionPill>
                    {actions}
                  </>
                ) : (
                  actions
                )
              }
              menu={menu}
              onRename={onRename}
              onToggleFold={onToggleFold}
              labels={headerLabels}
            />
            <CardFrameBody
              state={state}
              pad={pad}
              labels={labels}
              onRetry={onRetry}
              onConnect={onConnect}
              skeleton={skeleton}
            >
              {children}
            </CardFrameBody>
            {footer != null && <CardFrameFooter>{footer}</CardFrameFooter>}
          </>
        ) : (
          children
        )}
      </section>
    </CardFrameContext.Provider>
  );
});

/** The card shell with its parts: `CardFrame.Header`, `CardFrame.Tabs`, `CardFrame.Body`, `CardFrame.Footer`. */
export const CardFrame = Object.assign(CardFrameRoot, {
  Header: CardFrameHeader,
  Tabs: CardFrameTabs,
  Body: CardFrameBody,
  Footer: CardFrameFooter,
});
