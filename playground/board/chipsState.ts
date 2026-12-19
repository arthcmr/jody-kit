// In-memory timer and music state for the playground. The kit holds none (the cards read a ChipsHost); this is what an app
// would own. The timer only ticks once someone presses play, so a fresh board stays still for screenshots.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { SAMPLE_STATIONS, type ChipsHost } from 'jody-kit/widgets';

const STATIONS = SAMPLE_STATIONS.map((name, i) => ({ id: `station-${i + 1}`, name }));
const BASE = 25 * 60;

/**
 * A timer and a music state in React state, as a `ChipsHost`. `onBack` is called with the item to remove ("Back to the
 * top bar" takes the card off the board).
 */
export function useChipsState(onRemove: (id: string) => void): ChipsHost {
  const [seconds, setSeconds] = useState(BASE);
  const [running, setRunning] = useState(false);
  const [stationId, setStationId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.6);

  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [running]);
  useEffect(() => {
    if (running && seconds === 0) setRunning(false);
  }, [running, seconds]);

  const pick = useCallback(
    (id: string) => {
      if (id === stationId) setPlaying((p) => !p);
      else {
        setStationId(id);
        setPlaying(true);
      }
    },
    [stationId],
  );

  return useMemo<ChipsHost>(
    () => ({
      timer: {
        seconds,
        baseSeconds: BASE,
        running,
        onToggleRunning: () => setRunning((r) => (seconds > 0 ? !r : false)),
        onAddMinutes: (m) => setSeconds((s) => s + m * 60),
        onReset: () => {
          setRunning(false);
          setSeconds(BASE);
        },
        onSetSeconds: (s) => setSeconds(Math.max(0, Math.round(s))),
      },
      music: {
        stations: STATIONS,
        stationId,
        playing,
        volume,
        onStationPick: pick,
        onStop: () => {
          setStationId(null);
          setPlaying(false);
        },
        onVolumeChange: setVolume,
      },
      onBack: (_kind, item) => onRemove(item.id),
    }),
    [seconds, running, stationId, playing, volume, pick, onRemove],
  );
}
