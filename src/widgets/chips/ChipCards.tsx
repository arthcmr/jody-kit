import type { ReactNode } from 'react';
import { IconNote } from '../../icons';
import type { Item } from '../../board/core/types';
import { MusicBody, TimerBody } from './ChipBodies';
import { CardFrame } from '../data/CardFrame';
import { IconClockCard, IconDockToBar } from './icons';
import { CHIP_CARD_LABELS, useChipsHost } from './host';
import { formatTimer } from './timerFormat';

/** `item.data` of a timer card, used while the host passes no live state. */
export interface TimerCardData {
  seconds?: number;
  running?: boolean;
}
/** `item.data` of a music card, used while the host passes no live state. */
export interface MusicCardData {
  station?: string;
  playing?: boolean;
}

interface ChipShellProps {
  kind: 'timer' | 'music';
  icon: ReactNode;
  title: string;
  subtitle: string;
  selected?: boolean;
  backLabel: string;
  onBack: () => void;
  children: ReactNode;
}

/** Both cards are CardFrame's `tile` variant (D-122): the header drags, the body does not and scrolls only while selected. */
function ChipShell({ kind, icon, title, subtitle, selected, backLabel, onBack, children }: ChipShellProps) {
  return (
    <CardFrame variant="tile" label={title} data-kind={kind}>
      <CardFrame.Header
        title={title}
        icon={icon}
        subtitle={subtitle}
        action={{ icon: <IconDockToBar size={16} />, label: backLabel, onClick: onBack }}
      />
      <CardFrame.Body data-nodrag="" pad="none" fade={false} scroll={!!selected}>
        {children}
      </CardFrame.Body>
    </CardFrame>
  );
}

export interface ChipCardProps {
  /** The board item. */
  item: Item;
  /** True while this is the only selected card. */
  selected?: boolean;
}

/** The timer on the board: the panel's clock and buttons in the card look. */
export function TimerCard({ item, selected }: ChipCardProps) {
  const host = useChipsHost();
  const L = { ...CHIP_CARD_LABELS, ...host.labels };
  const d = (item.data ?? {}) as TimerCardData;
  const t = host.timer ?? { seconds: d.seconds ?? 25 * 60, running: !!d.running };
  return (
    <ChipShell
      kind="timer"
      icon={<IconClockCard size={18} />}
      title={L.timerTitle}
      subtitle={t.running ? L.running(formatTimer(t.seconds)) : L.timerIdle}
      selected={selected}
      backLabel={L.back}
      onBack={() => host.onBack?.('timer', item)}
    >
      <TimerBody {...t} big />
    </ChipShell>
  );
}

/** The music on the board: volume and stations in the card look. The player frame is not drawn: it plays out of sight. */
export function MusicCard({ item, selected }: ChipCardProps) {
  const host = useChipsHost();
  const L = { ...CHIP_CARD_LABELS, ...host.labels };
  const d = (item.data ?? {}) as MusicCardData;
  const m = host.music ?? { stationId: d.station ? 'sample' : null, playing: !!d.playing };
  const station = m.stations?.find((s) => s.id === m.stationId)?.name ?? d.station;
  const on = !!m.stationId && !!station;
  return (
    <ChipShell
      kind="music"
      icon={<IconNote size={18} strokeWidth={2.1} />}
      title={L.musicTitle}
      subtitle={on ? (m.playing ? L.playing(station) : L.paused(station)) : L.musicIdle}
      selected={selected}
      backLabel={L.back}
      onBack={() => host.onBack?.('music', item)}
    >
      <MusicBody {...m} player={undefined} />
    </ChipShell>
  );
}
