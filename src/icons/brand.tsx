// Brand marks (jody-app newtab/brand.jsx, overlays/Overlays.jsx). Image marks take a `src` URL and render an <img>:
// the kit ships no binary assets. Without a `src` they fall back to simple inline art so nothing breaks unprovided.
import { forwardRef, type ButtonHTMLAttributes, type Ref, type CSSProperties, type ImgHTMLAttributes } from 'react';
import { cx } from '../internal/cx';
import { createIcon } from './createIcon';
import { GOOGLE_G, GSI } from './brandColors';
import { IconJodyMark } from './board';

/** Props for {@link Wordmark}. */
export interface WordmarkProps {
  /** URL of the wordmark SVG (jody-app: `brand/jody-wordmark.svg`). Without it the word is set in the logo font. */
  src?: string;
  /** Height in px for the image, font size in px for the text. Default 30. */
  size?: number;
  /** Accessible text. Default "jody". */
  alt?: string;
  /** Extra classes, merged last. */
  className?: string;
  /** Inline style. */
  style?: CSSProperties;
}

/** The handwritten "jody" mark (brand.jsx:3). Image when `src` is given, else text in the logo font. Inverts on dark themes. */
export const Wordmark = forwardRef<HTMLElement, WordmarkProps>(function Wordmark(
  { src, size = 30, alt = 'jody', className, style },
  ref,
) {
  if (src) {
    return (
      <img
        ref={ref as Ref<HTMLImageElement>}
        data-jk="wordmark"
        src={src}
        alt={alt}
        draggable={false}
        className={cx('block w-auto select-none dark:invert', className)}
        style={{ height: size, ...style }}
      />
    );
  }
  return (
    <span
      ref={ref}
      data-jk="wordmark"
      role="img"
      aria-label={alt}
      className={cx('block select-none font-logo leading-none text-ink', className)}
      style={{ fontSize: size, ...style }}
    >
      jody
    </span>
  );
});

/** Props for {@link JodyIcon} and {@link JodyDot}. */
export interface JodyIconProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'width' | 'height'> {
  /** URL of the app icon, the J (jody-app: `brand/jody-icon.png`). Without it a blue chip with Jody's arrow is drawn. */
  src?: string;
  /** Size in px. Default 20. */
  size?: number;
  /** On a dark ground the icon gets a soft white edge, as in the prototype. */
  onDark?: boolean;
}

/** Jody's app icon (brand.jsx:7-9). */
export const JodyIcon = forwardRef<HTMLImageElement, JodyIconProps>(function JodyIcon(
  { src, size = 20, onDark = false, alt = 'Jody', className, style, ...rest },
  ref,
) {
  const glow = onDark ? { filter: 'drop-shadow(0 0 1px color-mix(in srgb, white 75%, transparent))' } : undefined;
  if (src) {
    return (
      <img
        ref={ref}
        data-jk="jody-icon"
        src={src}
        alt={alt}
        width={size}
        height={size}
        draggable={false}
        {...rest}
        className={cx('block shrink-0 object-contain', className)}
        style={{ ...glow, ...style }}
      />
    );
  }
  return (
    <span
      data-jk="jody-icon"
      role="img"
      aria-label={alt}
      className={cx('grid shrink-0 place-items-center rounded-full bg-jody text-white', className)}
      style={{ width: size, height: size, ...glow, ...style }}
    >
      <IconJodyMark size={Math.round(size * 0.7)} />
    </span>
  );
});

/** Jody's avatar chip in bubbles, 22 px by default (overlays/Overlays.jsx:18). */
export const JodyDot = forwardRef<HTMLImageElement, JodyIconProps>(function JodyDot({ size = 22, ...rest }, ref) {
  return <JodyIcon ref={ref} size={size} {...rest} />;
});

/** Props for {@link JodyLogo}. */
export interface JodyLogoProps {
  /** URL of the logo SVG (jody-app: `brand/jody-logo.svg`). Without it "jody" is set in the logo font. */
  src?: string;
  /** Pin to the bottom left of the window as jody-app does. Default true; set false to place it yourself. */
  fixed?: boolean;
  /** Extra classes, merged last. */
  className?: string;
}

/** The logo that sits at the bottom left of the board (overlays/Overlays.jsx:190-194). Not interactive. */
export function JodyLogo({ src, fixed = true, className }: JodyLogoProps) {
  if (src) {
    return (
      <img
        data-jk="jody-logo"
        src={src}
        alt="Jody"
        className={cx(
          'pointer-events-none h-7 w-auto select-none opacity-80 dark:invert',
          fixed && 'fixed bottom-5 left-6 z-[50]',
          className,
        )}
      />
    );
  }
  return (
    <div
      data-jk="jody-logo"
      role="img"
      aria-label="Jody"
      className={cx(
        'pointer-events-none select-none font-logo text-[30px] leading-none text-ink opacity-80',
        fixed && 'fixed bottom-4 left-6 z-[50]',
        className,
      )}
    >
      jody
    </div>
  );
}

/** Props for the connector image marks. */
export interface BrandImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'width' | 'height'> {
  /** Image URL (jody-app: `brand/<name>.png`). */
  src: string;
  /** Size in px. Default 20. */
  size?: number;
}

const BrandImage = forwardRef<HTMLImageElement, BrandImageProps>(function BrandImage(
  { src, size = 20, alt = '', className, ...rest },
  ref,
) {
  return (
    <img
      ref={ref}
      data-jk="brand-image"
      src={src}
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      {...rest}
      className={cx('block shrink-0 object-contain', className)}
    />
  );
});

/** Gmail logo image (brand.jsx:10). */
export const GmailLogo = forwardRef<HTMLImageElement, BrandImageProps>(function GmailLogo(
  { alt = 'Gmail', ...rest },
  ref,
) {
  return <BrandImage ref={ref} alt={alt} {...rest} />;
});
/** Slack logo image (brand.jsx:11). */
export const SlackLogo = forwardRef<HTMLImageElement, BrandImageProps>(function SlackLogo(
  { alt = 'Slack', ...rest },
  ref,
) {
  return <BrandImage ref={ref} alt={alt} {...rest} />;
});
/** Spotify logo image (brand.jsx:12). */
export const SpotifyLogo = forwardRef<HTMLImageElement, BrandImageProps>(function SpotifyLogo(
  { alt = 'Spotify', ...rest },
  ref,
) {
  return <BrandImage ref={ref} alt={alt} {...rest} />;
});

/** Google's "G" in its standard colors: never recolor or resize it (brand.jsx:17-24). */
export const GoogleG = createIcon(
  'GoogleG',
  '0 0 48 48',
  <>
    <path
      fill={GOOGLE_G.red}
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill={GOOGLE_G.blue}
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill={GOOGLE_G.yellow}
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill={GOOGLE_G.green}
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </>,
  { fill: 'none', stroke: 'none' },
);

/** Props for {@link GoogleButton}. */
export interface GoogleButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Button text. Default "Sign in with Google". */
  label?: string;
  /** Text while `busy`. Default "Signing in...". */
  busyLabel?: string;
  /** Shows the busy text and disables the button. */
  busy?: boolean;
  /** `auto` follows the page theme (`data-theme="dark"`); `light` and `dark` force Google's two button themes. Default `auto`. */
  theme?: 'auto' | 'light' | 'dark';
}

const cssVars = (t: Record<'bg' | 'stroke' | 'text' | 'hover' | 'active', string>, p: string) => ({
  [`--${p}-bg`]: t.bg,
  [`--${p}-stroke`]: t.stroke,
  [`--${p}-text`]: t.text,
  [`--${p}-hover`]: t.hover,
  [`--${p}-active`]: t.active,
});

const LIGHT_CLASSES =
  'bg-[var(--l-bg)] text-[var(--l-text)] shadow-[inset_0_0_0_1px_var(--l-stroke)] hover:bg-[var(--l-hover)] active:bg-[var(--l-active)]';
const DARK_CLASSES =
  'bg-[var(--d-bg)] text-[var(--d-text)] shadow-[inset_0_0_0_1px_var(--d-stroke)] hover:bg-[var(--d-hover)] active:bg-[var(--d-active)]';

/**
 * The Google sign-in button, per developers.google.com/identity/branding-guidelines (brand.jsx:25-30, styles.css `.gsi-btn`):
 * standard-colour G at 20 px, pill shape, 40 px tall, Google Sans Medium 14/20, 12 px before the G and 12 px after the text.
 */
export const GoogleButton = forwardRef<HTMLButtonElement, GoogleButtonProps>(function GoogleButton(
  {
    label = 'Sign in with Google',
    busyLabel = 'Signing in…',
    busy = false,
    theme = 'auto',
    disabled,
    className,
    style,
    type = 'button',
    ...rest
  },
  ref,
) {
  const vars = { ...cssVars(GSI.light, 'l'), ...cssVars(GSI.dark, 'd') } as CSSProperties;
  return (
    <button
      ref={ref}
      type={type}
      data-jk="google-button"
      data-nodrag
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cx(
        'focus-ring inline-flex h-10 cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-full px-3 font-[Google_Sans,Roboto,var(--font-sans)] text-[14px] font-medium leading-5 tracking-[0.25px] transition-colors duration-150 disabled:cursor-default disabled:opacity-70',
        theme === 'dark' ? DARK_CLASSES : LIGHT_CLASSES,
        theme === 'auto' &&
          "[[data-theme='dark']_&]:bg-[var(--d-bg)] [[data-theme='dark']_&]:text-[var(--d-text)] [[data-theme='dark']_&]:shadow-[inset_0_0_0_1px_var(--d-stroke)] [[data-theme='dark']_&]:hover:bg-[var(--d-hover)] [[data-theme='dark']_&]:active:bg-[var(--d-active)]",
        className,
      )}
      style={{ ...vars, ...style }}
      {...rest}
    >
      <GoogleG size={20} className="block" />
      <span>{busy ? busyLabel : label}</span>
    </button>
  );
});
