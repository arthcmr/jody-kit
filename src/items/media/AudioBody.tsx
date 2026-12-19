import { useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { fmtDur } from './kinds';

export interface AudioBodyProps {
  /** Audio URL; the button is disabled without it. */
  url?: string | null;
  /** Duration in seconds (from the file's metadata). */
  dur?: number;
  /** 56 waveform peaks, 0 to 1; a sine pattern shows when missing. */
  peaks?: number[];
  /** Label for the play button. */
  playLabel?: string;
  /** Label for the pause button. */
  pauseLabel?: string;
}

const FALLBACK_PEAKS = Array.from({ length: 56 }, (_, i) => 0.3 + 0.5 * Math.abs(Math.sin(i * 0.7)));

/** The audio card's body: round play button, clickable waveform, time (MediaCard.jsx AudioBody). */
export function AudioBody({ url, dur = 0, peaks, playLabel = 'Play', pauseLabel = 'Pause' }: AudioBodyProps) {
  const a = useRef<HTMLAudioElement>(null);
  const [on, setOn] = useState(false);
  const [t, setT] = useState(0);
  const bars = peaks?.length ? peaks : FALLBACK_PEAKS;
  const k = dur ? t / dur : 0;
  return (
    <div data-jk="audio-body" className="flex h-full items-center gap-3 rounded-[14px] bg-[color:var(--panel2)] px-3">
      <button
        type="button"
        data-nodrag
        onClick={() => {
          const el = a.current;
          if (!el) return;
          if (el.paused) el.play().catch(() => {});
          else el.pause();
        }}
        className="focus-ring grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[color:var(--acc)] text-white"
        aria-label={on ? pauseLabel : playLabel}
        disabled={!url}
      >
        {on ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="ml-0.5" />}
      </button>
      <div
        data-nodrag
        data-jk-part="wave"
        role="presentation"
        className="flex h-12 flex-1 cursor-pointer items-center gap-[2px]"
        onPointerDown={(e) => {
          const el = a.current;
          if (!el || !dur) return;
          const r = e.currentTarget.getBoundingClientRect();
          el.currentTime = ((e.clientX - r.x) / r.width) * dur;
        }}
      >
        {bars.map((p, i) => (
          <i
            key={i}
            className="jk-wave-bar"
            data-played={i / bars.length <= k ? '' : undefined}
            style={{ height: `${Math.max(10, p * 100)}%` }}
          />
        ))}
      </div>
      <span className="w-10 shrink-0 text-right text-[12px] tabular-nums text-[color:var(--mute)]">
        {fmtDur(on || t ? t : dur)}
      </span>
      {url && (
        <audio
          ref={a}
          src={url}
          preload="metadata"
          onPlay={() => setOn(true)}
          onPause={() => setOn(false)}
          onEnded={() => setOn(false)}
          onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
        />
      )}
    </div>
  );
}
