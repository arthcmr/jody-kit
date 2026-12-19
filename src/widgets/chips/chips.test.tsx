import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { resolveCaps } from '../../board/core/model';
import type { Item } from '../../board/core/types';
import { MusicBody, TimerBody, type TimerStation } from './ChipBodies';
import { MusicCard, TimerCard } from './ChipCards';
import { ChipsHostProvider } from './host';
import { chipWidgets } from './widgets';

const stations: TimerStation[] = [
  { id: 'rain', name: 'Rain on a roof', note: 'Soft and steady' },
  { id: 'keys', name: 'Late night keys' },
];
const item = (type: string, data: Record<string, unknown> = {}): Item => ({
  id: `${type}1`,
  type,
  x: 0,
  y: 0,
  w: 340,
  h: 256,
  data,
});
const def = (t: string) => chipWidgets.find((w) => w.type === t)!;

describe('TimerBody add buttons', () => {
  it('calls onAddMinutes with 1, 5 and 10', async () => {
    const user = userEvent.setup();
    const add = vi.fn();
    render(<TimerBody seconds={60} running={false} onAddMinutes={add} />);
    for (const n of [1, 5, 10])
      await user.click(screen.getByRole('button', { name: `Add ${n} minute${n > 1 ? 's' : ''}` }));
    expect(add.mock.calls).toEqual([[1], [5], [10]]);
  });
  it('onAddMinute stays an alias for one minute', async () => {
    const user = userEvent.setup();
    const add = vi.fn();
    render(<TimerBody seconds={60} running={false} onAddMinute={add} />);
    expect(screen.getAllByRole('button', { name: /^Add / })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Add 1 minute' }));
    expect(add).toHaveBeenCalledOnce();
  });
  it('labels can be replaced', () => {
    render(
      <TimerBody
        seconds={60}
        running={false}
        onAddMinutes={() => {}}
        labels={{ addMinutes: (n) => `+${n}`, addMinutesAria: (n) => `Mais ${n}` }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Mais 5' })).toHaveTextContent('+5');
  });
});

describe('card subtitles', () => {
  const timer = (t: { seconds: number; running: boolean }) => (
    <ChipsHostProvider value={{ timer: t }}>
      <TimerCard item={item('timer')} />
    </ChipsHostProvider>
  );
  it('timer', () => {
    const { rerender } = render(timer({ seconds: 754, running: true }));
    expect(screen.getByText('Running · 12:34 left')).toBeInTheDocument();
    rerender(timer({ seconds: 754, running: false }));
    expect(screen.getByText('Click the clock to set how long')).toBeInTheDocument();
  });
  it('music', () => {
    const music = (m: { stationId: string | null; playing: boolean }) => (
      <ChipsHostProvider value={{ music: { stations, ...m } }}>
        <MusicCard item={item('music')} />
      </ChipsHostProvider>
    );
    const { rerender } = render(music({ stationId: 'rain', playing: true }));
    expect(screen.getByText('Playing · Rain on a roof')).toBeInTheDocument();
    rerender(music({ stationId: 'rain', playing: false }));
    expect(screen.getByText('Paused · Rain on a roof')).toBeInTheDocument();
    rerender(music({ stationId: null, playing: false }));
    expect(screen.getByText('Pick a station')).toBeInTheDocument();
  });
  it('reads item.data without a provider', () => {
    render(<MusicCard item={item('music', { station: 'Quiet harbour', playing: true })} />);
    expect(screen.getByText('Playing · Quiet harbour')).toBeInTheDocument();
  });
});

describe('Back to the top bar', () => {
  it.each([
    ['timer', TimerCard],
    ['music', MusicCard],
  ] as const)('%s calls onBack with the item', async (kind, Card) => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    const it = item(kind);
    render(
      <ChipsHostProvider value={{ onBack }}>
        <Card item={it} />
      </ChipsHostProvider>,
    );
    const btn = screen.getByRole('button', { name: 'Back to the top bar' });
    expect(btn).toHaveAttribute('title', 'Back to the top bar');
    await user.click(btn);
    expect(onBack).toHaveBeenCalledWith(kind, it);
  });
});

describe('card shell', () => {
  it('scrolls the body only while selected', () => {
    const { container, rerender } = render(<TimerCard item={item('timer')} />);
    expect(container.querySelector('[data-jk-part="body"]')).toHaveClass('overflow-hidden');
    rerender(<TimerCard item={item('timer')} selected />);
    expect(container.querySelector('[data-jk-part="body"]')).toHaveClass('overflow-y-auto');
  });
});

describe('definitions', () => {
  it('declare timer and music', () => {
    expect(chipWidgets.map((w) => w.type)).toEqual(['timer', 'music']);
  });
  it('resolve the capabilities the app has', () => {
    for (const t of ['timer', 'music']) {
      const caps = resolveCaps(def(t), item(t));
      expect(caps.move).toEqual({ handle: 'header' });
      expect(caps.resize).toBeTruthy();
      expect(caps.link).toBe(false);
      expect(caps.tabs).toBe(false);
      expect(caps.dock).toBeTruthy();
      expect(caps.fold).toBeTruthy();
      expect(caps.corner).toEqual({ radius: 22 });
    }
  });
  it('create the default sizes', () => {
    expect(def('timer').create!({ x: 5, y: 6 })).toMatchObject({ x: 5, y: 6, w: 340, h: 256 });
    expect(def('music').create!({ x: 5, y: 6 })).toMatchObject({ w: 360, h: 430 });
  });
  it('mins fit the default sizes', () => {
    for (const t of ['timer', 'music']) {
      const r = resolveCaps(def(t), item(t)).resize as { min: { w: number; h: number } };
      const c = def(t).create!({ x: 0, y: 0 }) as { w: number; h: number };
      expect(r.min.w).toBeLessThanOrEqual(c.w);
      expect(r.min.h).toBeLessThanOrEqual(c.h);
    }
  });
  it('samples are seeded and synthetic', () => {
    expect(def('timer').sample(3)).toEqual(def('timer').sample(3));
    expect(def('music').sample(3)).toEqual(def('music').sample(3));
    expect(typeof (def('music').sample(1) as { station: string }).station).toBe('string');
  });
  it('MusicBody without stations shows no list', () => {
    render(<MusicBody />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
