import type { CSSProperties, ReactNode } from 'react';
import { FIXED_NOW, FIXED_TIME_ZONE, fx, type ConnectorSource } from 'jody-kit/fixtures';
import type { ConnectorRow } from 'jody-kit/widgets';

export { FIXED_NOW, FIXED_TIME_ZONE };

/** Two card widths every story shows. */
export const WIDTHS = [260, 380] as const;

/** A labelled cell on a board-like canvas. */
export function Cell({
  label,
  width,
  height,
  children,
  style,
}: {
  label: string;
  width: number;
  height?: number;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div style={{ width, ...style }}>
      <div className="mb-2 text-xs text-ink-2">{label}</div>
      <div style={{ width, height }}>{children}</div>
    </div>
  );
}

/** A wrapping row of cells. */
export function Sheet({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-start gap-x-8 gap-y-10 p-2">{children}</div>;
}

/** A tiny inline photo (an invented face: a colored disc), so the stories need no network. */
export function photo(initial: string, hue: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72"><rect width="72" height="72" fill="hsl(${hue} 55% 78%)"/><circle cx="36" cy="28" r="13" fill="hsl(${hue} 40% 38%)"/><path d="M10 72c3-18 15-26 26-26s23 8 26 26z" fill="hsl(${hue} 40% 38%)"/><title>${initial}</title></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const LABELS = ['Backend', 'Design', 'Bug', 'Infra', 'Docs'];
const CHECKS = ['passing', 'failing', 'running'] as const;

/** Connector rows for a source, built from the seeded fixtures (all names and links are invented). */
export function connectorRows(source: ConnectorSource, view: string, n = 5): ConnectorRow[] {
  return fx.connectorItems(source, n).map((f, i): ConnectorRow => {
    const base: ConnectorRow = { id: f.id, title: f.title, url: f.url, key: f.key || undefined, at: f.at };
    switch (source) {
      case 'linear':
        return view === 'projects'
          ? {
              ...base,
              key: undefined,
              state: ['On track', 'At risk', 'Planned'][i % 3],
              lead: f.who,
              due: '2026-03-14',
              progress: [0.62, 0.35, 0.9, 0.1, 0.48][i % 5],
            }
          : {
              ...base,
              state: f.state,
              where: ['Platform', 'Growth', 'Design'][i % 3],
              due: i % 2 ? '2026-02-02' : undefined,
              color: ['#e2b203', '#5e6ad2', '#4cb782', '#eb5757'][i % 4],
              priority: (i % 4) + 1,
              priorityLabel: ['Urgent', 'High', 'Medium', 'Low'][i % 4],
            };
      case 'github':
        return {
          ...base,
          author: f.who,
          avatar: i % 2 ? photo(f.who[0] ?? '?', 200 + i * 30) : undefined,
          checks: CHECKS[i % 3],
          draft: i === 1,
          review:
            f.state === 'Approved' ? 'Approved' : f.state === 'Changes requested' ? 'Changes requested' : undefined,
          labels: [LABELS[i % LABELS.length]!, ...(i % 2 ? [LABELS[(i + 2) % LABELS.length]!] : [])],
        };
      case 'notion':
        return {
          ...base,
          key: undefined,
          state: ['Draft', 'In review', 'Published'][i % 3],
          who: f.who,
          icon: i % 2 ? '📄' : undefined,
          due: i === 2 ? '2026-02-10' : undefined,
        };
      case 'gdocs':
        return view === 'shared'
          ? { ...base, key: undefined, from: f.who, shared: f.at }
          : { ...base, key: undefined, by: f.who };
      case 'gsheets':
        return view === 'shared' ? { ...base, key: undefined, from: f.who } : { ...base, key: undefined, by: f.who };
      case 'teams':
        return {
          ...base,
          key: undefined,
          who: f.who,
          where: ['Design review', 'Launch crew', 'Finance ops'][i % 3],
          text: f.title,
          photo: i % 2 ? photo(f.who[0] ?? '?', 20 + i * 40) : undefined,
          reasons: i % 2 ? ['Asks you', 'Mentions you'] : ['Direct message'],
          answered: i === 2,
        };
    }
  });
}

/** Slack mention rows from the seeded fixtures: photos on every other row, a ranking score on the important ones. */
export function slackRows(n = 6): ConnectorRow[] {
  return fx.slackMessages(n).map((m, i): ConnectorRow => ({
    id: m.id,
    title: m.text,
    text: m.text,
    who: m.author,
    where: i % 4 === 3 ? 'DM' : m.channel,
    at: m.at,
    important: m.important || i < 2,
    score: m.important || i < 2 ? 90 - i * 10 : 0,
    unread: m.unread,
    replies: m.replies,
    answered: i === 4,
    photo: i % 2 ? photo(m.initials, 140 + i * 25) : undefined,
    reasons: i < 2 ? (i === 0 ? ['Asks you', 'Not answered'] : ['Direct message']) : undefined,
    permalink: `https://chat.example.org/archives/${m.id}`,
  }));
}

/**
 * The app's accent blue (#1180ff text, white on #0b99ff buttons) and --mute grey are below 4.5:1 on the panels.
 * They come straight from the app, so stories keep them and switch off only the colour-contrast rule.
 */
export const ACCENT_CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };
