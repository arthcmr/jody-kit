import { useState } from 'react';
import { cx } from '../../internal/cx';
import { ON_TINT } from './tones';
import { hostOf } from './urls';

export interface LinkFaviconProps {
  /** The page URL (its first letter is the fallback). */
  url: string;
  /** Icon URL from the preview. */
  icon?: string;
  /** Square size in px. Default 24. */
  size?: number;
  className?: string;
}

/** The site's icon, or its first letter on an accent tile when there is none or it fails (links/LinkViews.jsx:57-67). */
export function LinkFavicon({ url, icon, size = 24, className }: LinkFaviconProps) {
  const [ok, setOk] = useState(true);
  if (icon && ok)
    return (
      <img
        data-jk="link-favicon"
        src={icon}
        alt=""
        draggable={false}
        referrerPolicy="no-referrer"
        onError={() => setOk(false)}
        className={cx('flex-none rounded-[6px] object-contain', className)}
        style={{ width: size, height: size }}
      />
    );
  return (
    <span
      data-jk="link-favicon"
      aria-hidden="true"
      className={cx('grid flex-none place-items-center rounded-[7px] bg-[color:var(--acc)] font-bold', className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.5), color: ON_TINT }}
    >
      {(hostOf(url)[0] || '?').toUpperCase()}
    </span>
  );
}
