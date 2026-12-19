import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Item } from '../board/core/types';
import { ChipsHostProvider, MusicCard, TimerCard, type TimerStation } from '../widgets/chips';
import { TimerPanel } from './TimerPanel';

const stations: TimerStation[] = [
  { id: 'rain', name: 'Rain on a roof', note: 'Soft and steady' },
  { id: 'keys', name: 'Late night keys' },
];
const item = (type: string): Item => ({ id: `${type}1`, type, x: 0, y: 0, w: 340, h: 256, data: {} });

describe('bodies are shared by the panel and the card', () => {
  it('TimerBody renders the same markup in the panel and in the card', () => {
    const props = { seconds: 1500, running: false, onToggleRunning: () => {}, onAddMinutes: () => {} };
    const { container: panel } = render(<TimerPanel {...props} part="timer" />);
    const { container: cardC } = render(
      <ChipsHostProvider value={{ timer: props }}>
        <TimerCard item={item('timer')} />
      </ChipsHostProvider>,
    );
    const a = panel.querySelector('[data-jk="timer-body"]')!;
    const b = cardC.querySelector('[data-jk="timer-body"]')!;
    const norm = (el: Element) => el.outerHTML.replace(/(id|for|aria-labelledby)="[^"]*"/g, '').replace(/\s+/g, ' ');
    // the card's play button is larger; everything else matches
    expect(norm(b).replace('h-12 w-12', 'h-11 w-11')).toBe(norm(a));
  });

  it('MusicBody renders the same stations in the panel and the card; the card draws no player', () => {
    const props = {
      stations,
      stationId: 'rain',
      playing: true,
      volume: 0.4,
      onVolumeChange: () => {},
      onStop: () => {},
    };
    const { container: panel } = render(
      <TimerPanel
        seconds={1}
        running={false}
        onToggleRunning={() => {}}
        part="music"
        {...props}
        player={<i>frame</i>}
      />,
    );
    const { container: cardC } = render(
      <ChipsHostProvider value={{ music: { ...props, player: <i>frame</i> } }}>
        <MusicCard item={item('music')} />
      </ChipsHostProvider>,
    );
    expect(screen.getAllByText('frame')).toHaveLength(1);
    expect(
      panel
        .querySelector('[data-jk="music-body"]')!
        .innerHTML.replace(/<div class="mt-3"><i>frame<\/i><\/div>/, '')
        .replace(/(id|for|aria-labelledby)="[^"]*"/g, ''),
    ).toBe(cardC.querySelector('[data-jk="music-body"]')!.innerHTML.replace(/(id|for|aria-labelledby)="[^"]*"/g, ''));
  });
});
