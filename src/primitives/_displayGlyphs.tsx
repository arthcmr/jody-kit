import type { SVGProps } from 'react';

/** A plain person silhouette, the Avatar fallback when there is no name or photo. Stroke follows currentColor. */
export function PersonGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20c.6-3.6 3.5-5.6 7-5.6s6.4 2 7 5.6" />
    </svg>
  );
}
