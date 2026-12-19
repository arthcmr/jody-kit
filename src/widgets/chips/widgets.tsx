import { Clock3, Music2 } from 'lucide-react';
import { card } from '../../board/core/model';
import { sampleRng, type SampleSeed } from '../../items/media/samples';
import { defineWidget, type AnyWidgetDef, type WidgetRenderProps } from '../../board/react/defs';
import { MusicCard, TimerCard } from './ChipCards';

/** Invented stations for samples. */
export const SAMPLE_STATIONS = ['Rain on a roof', 'Late night keys', 'Quiet harbour', 'Sunday kitchen'] as const;

/** Timer card size and floor: the clock, three add buttons and the play button need about 300 x 220. */
export const TIMER_CARD_SIZE = { w: 340, h: 256 } as const;
export const TIMER_CARD_MIN = { w: 300, h: 220 } as const;
/** Music card size and floor: volume and one station row. */
export const MUSIC_CARD_SIZE = { w: 360, h: 430 } as const;
export const MUSIC_CARD_MIN = { w: 300, h: 260 } as const;

const icon = (I: typeof Clock3) => I as unknown as NonNullable<AnyWidgetDef['icon']>;

/**
 * Capabilities as the app has them for these two types (jody-app D-122): drag by the header, free resize, dock and fold
 * like any card; no link (they are not in the connectable list) and no tabs (widgets only). The radius is 22.
 */
const chipCaps = (min: { w: number; h: number }) =>
  card({ min, move: { handle: 'header' }, link: false, tabs: false, corner: { radius: 22 } });

function TimerRender({ item, api }: WidgetRenderProps) {
  return <TimerCard item={item} selected={api.selected} />;
}
function MusicRender({ item, api }: WidgetRenderProps) {
  return <MusicCard item={item} selected={api.selected} />;
}

/** A chip widget declaration plus `sample(seed)`: seeded, synthetic `item.data`. */
export type ChipWidgetDef = AnyWidgetDef & { sample: (seed?: SampleSeed) => Record<string, unknown> };

/**
 * The timer and music card declarations. Mount a `ChipsHostProvider` above the board to feed them live state;
 * without one they show their `item.data`.
 */
export const chipWidgets: ChipWidgetDef[] = [
  Object.assign(
    defineWidget({
      type: 'timer',
      title: 'Timer',
      icon: icon(Clock3),
      category: 'other',
      render: TimerRender,
      caps: chipCaps(TIMER_CARD_MIN),
      create: (at) => ({ x: at.x, y: at.y, ...TIMER_CARD_SIZE, data: {} }),
    }),
    {
      sample: (seed: SampleSeed = 1): Record<string, unknown> => {
        const r = sampleRng(`timer:${seed}`);
        return { seconds: r.int(3, 40) * 60 + r.int(0, 59), running: r.next() > 0.5 };
      },
    },
  ),
  Object.assign(
    defineWidget({
      type: 'music',
      title: 'Music',
      icon: icon(Music2),
      category: 'other',
      render: MusicRender,
      caps: chipCaps(MUSIC_CARD_MIN),
      create: (at) => ({ x: at.x, y: at.y, ...MUSIC_CARD_SIZE, data: {} }),
    }),
    {
      sample: (seed: SampleSeed = 1): Record<string, unknown> => {
        const r = sampleRng(`music:${seed}`);
        return { station: r.pick(SAMPLE_STATIONS), playing: r.next() > 0.5 };
      },
    },
  ),
];
