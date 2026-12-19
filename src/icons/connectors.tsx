// Connector marks. jody-app draws service logos from PNGs in public/brand (ConnCard, Gallery); only Slack's four pills are
// inline SVG (dock/Gallery.jsx:246-253). The kit takes the image URL as a prop and never ships the files.
import { forwardRef, useState, type ImgHTMLAttributes, type ReactNode } from 'react';
import { createIcon } from './createIcon';
import { SLACK } from './brandColors';
import { cx } from '../internal/cx';

/** `SlackMark`: Slack's four pills, in its brand colors (dock/Gallery.jsx:247-252). */
export const IconSlackMark = createIcon(
  'IconSlackMark',
  '0 0 24 24',
  <>
    <rect x="3" y="10" width="8" height="3.4" rx="1.7" fill={SLACK.cyan} />
    <rect x="10.6" y="3" width="3.4" height="8" rx="1.7" fill={SLACK.green} />
    <rect x="13" y="10.6" width="8" height="3.4" rx="1.7" fill={SLACK.yellow} />
    <rect x="10" y="13" width="3.4" height="8" rx="1.7" fill={SLACK.red} />
  </>,
  { fill: 'none', stroke: 'none' },
);

/** Props for {@link ConnectorLogo}. */
export interface ConnectorLogoProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'width' | 'height'> {
  /** URL of the service logo (jody-app uses `brand/<source>.png`). */
  src?: string;
  /** Size in px. Default 22. */
  size?: number;
  /** Shown when there is no `src` or the image fails to load. Jody wraps a plain icon at 62% of `size`. */
  fallback?: ReactNode;
}

/** `ConnLogo` (tasks/ConnCard.jsx:58-67): a service logo that falls back to a plain icon on a soft tile when the image is missing. */
export const ConnectorLogo = forwardRef<HTMLImageElement, ConnectorLogoProps>(function ConnectorLogo(
  { src, size = 22, fallback, alt = '', className, ...rest },
  ref,
) {
  const [bad, setBad] = useState(false);
  if (src && !bad) {
    return (
      <img
        ref={ref}
        data-jk="connector-logo"
        src={src}
        alt={alt}
        width={size}
        height={size}
        draggable={false}
        {...rest}
        onError={() => setBad(true)}
        className={cx('block shrink-0 object-contain', className)}
      />
    );
  }
  return (
    <span
      data-jk="connector-logo"
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={cx('grid shrink-0 place-items-center rounded-[7px] bg-[color:var(--panel2)] text-ink', className)}
      style={{ width: size, height: size }}
    >
      {fallback}
    </span>
  );
});
