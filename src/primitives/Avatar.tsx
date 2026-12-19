import { forwardRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx';
import { PersonGlyph } from './_displayGlyphs';

/** Diameter: xs 24px, sm 28px, md 36px, lg 44px. */
export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';
/** Colour of the initials fill. Derived from `name` when not set. */
export type AvatarTone = 'blue' | 'green' | 'amber' | 'violet' | 'rose' | 'neutral' | 'ink';
/** Circle or rounded square. */
export type AvatarShape = 'circle' | 'rounded';

export interface AvatarProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** Photo URL. Falls back to initials when missing or when it fails to load. */
  src?: string;
  /** Person name. Gives the initials, the deterministic tone and the accessible name. */
  name?: string;
  /** Icon shown when there is no photo. Wins over initials. */
  icon?: ReactNode;
  /** Diameter. Defaults to `md`. */
  size?: AvatarSize;
  /** Fill tone for initials and icon. Defaults to a tone picked from `name`. */
  tone?: AvatarTone;
  /** Circle or rounded square. Defaults to `circle`. */
  shape?: AvatarShape;
  /** Accessible name. Defaults to `name`; with neither, the avatar is decorative. */
  label?: string;
}

const TONES: readonly AvatarTone[] = ['blue', 'green', 'amber', 'violet', 'rose'];

/** First letters of the first two words, with any `<email>` part dropped; "?" when there is nothing. */
export function initialsOf(name: string | null | undefined): string {
  const words = String(name ?? '')
    .replace(/<[^>]*>/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  const out = words
    .map((w) => Array.from(w)[0]!)
    .join('')
    .toUpperCase();
  return out || '?';
}

/** Stable tone for a name: the same name always gets the same colour. */
export function toneFor(name: string | null | undefined): AvatarTone {
  const s = String(name ?? '')
    .trim()
    .toLowerCase();
  if (!s) return 'neutral';
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return TONES[h % TONES.length]!;
}

/** Photo, initials or icon avatar. Initials look matches jody-app Slack and inbox avatars. */
export const Avatar = forwardRef<HTMLSpanElement, AvatarProps>(function Avatar(
  { src, name, icon, size = 'md', tone, shape = 'circle', label, className, ...rest },
  ref,
) {
  const [failed, setFailed] = useState<string | null>(null);
  const showPhoto = !!src && failed !== src;
  const accessible = label ?? name;
  let content: ReactNode;
  let kind: 'photo' | 'icon' | 'initials';
  if (showPhoto) {
    kind = 'photo';
    content = (
      <img
        src={src}
        alt=""
        loading="lazy"
        draggable={false}
        referrerPolicy="no-referrer"
        onError={() => setFailed(src ?? null)}
      />
    );
  } else if (icon != null) {
    kind = 'icon';
    content = icon;
  } else if (name) {
    kind = 'initials';
    content = <span aria-hidden="true">{initialsOf(name)}</span>;
  } else {
    kind = 'icon';
    content = <PersonGlyph />;
  }
  return (
    <span
      ref={ref}
      data-jk="avatar"
      data-kind={kind}
      data-size={size}
      data-shape={shape}
      data-tone={tone ?? toneFor(name)}
      role={accessible ? 'img' : undefined}
      aria-label={accessible || undefined}
      aria-hidden={accessible ? undefined : true}
      className={cx('jk-avatar', className)}
      {...rest}
    >
      {content}
    </span>
  );
});
