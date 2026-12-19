import type { ReactNode } from 'react';

const PATHS: Record<string, ReactNode> = {
  bold: <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zm0 7h7a3.5 3.5 0 0 1 0 7H7z" />,
  italic: <path d="M10 5h8M6 19h8M14 5l-4 14" />,
  strike: (
    <path d="M5 12h14M16 7.5C15.4 6 13.9 5 12 5c-2.5 0-4 1.3-4 3.2 0 1.4 1 2.4 3.2 3M8 16.5c.6 1.5 2.1 2.5 4 2.5 2.5 0 4-1.3 4-3.2 0-.7-.2-1.3-.6-1.8" />
  ),
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  olist: (
    <path d="M10 6h10M10 12h10M10 18h10M4 5h1.5v4M4 9h3M4 14.5c0-.8.7-1.5 1.5-1.5S7 13.7 7 14.5c0 1-3 2-3 3.5h3" />
  ),
  ulist: <path d="M10 6h10M10 12h10M10 18h10M5 6h.01M5 12h.01M5 18h.01" />,
  quote: <path d="M5 5v14M10 8h9M10 12h9M10 16h6" />,
  code: <path d="M9 8l-4 4 4 4M15 8l4 4-4 4" />,
  block: <path d="M4 5h16v14H4zM9 10l-2 2 2 2M15 10l2 2-2 2" />,
  plus: <path d="M12 6v12M6 12h12" />,
  aa: (
    <path d="M3 18l4.5-12L12 18M4.6 14h5.8M14 13.5c0-1.4 1.1-2.5 2.6-2.5s2.4 1 2.4 2.5V18M19 15.5c-1.3-.6-5 -.6-5 1.3 0 .8.6 1.4 1.6 1.4 1.8 0 3.4-1.2 3.4-2.7" />
  ),
  emoji: (
    <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14.5c.8 1.2 2 1.8 3.5 1.8s2.7-.6 3.5-1.8M9 9.5h.01M15 9.5h.01" />
  ),
  at: <path d="M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zm0 0v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1" />,
  video: <path d="M4 7h11v10H4zM15 10.5l5-3v9l-5-3" />,
  mic: <path d="M12 4a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v3" />,
  slash: <path d="M5 4h14v16H5zM14 8l-4 8" />,
  send: <path d="M4.5 4.8 20 12 4.5 19.2l2.3-7.2zM6.8 12H13" />,
  chev: <path d="M8 10l4 4 4-4" />,
  spark: (
    <path d="M12 3.5l1.8 4.7 4.7 1.8-4.7 1.8L12 16.5l-1.8-4.7L5.5 10l4.7-1.8zM18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
};

/** Name of one of the drawn Slack glyphs. */
export type SlackIconName = keyof typeof PATHS;

/** A Slack-style stroke icon. Always decorative (`aria-hidden`); the control around it carries the name. */
export function SkIcon({ k, size = 18 }: { k: SlackIconName; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[k]}
    </svg>
  );
}
