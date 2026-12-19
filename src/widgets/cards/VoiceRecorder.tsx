import {
  forwardRef,
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cx } from '../../internal/cx';
import { Button } from '../../primitives/Button';
import { IconButton } from '../../primitives/IconButton';
import { IconMic, IconPause, IconPlay, IconStop } from '../../icons/cards';
import { createMediaRecorder, type VoiceRecorderEngine, type VoiceRecording } from './mediaRecorder';

/** Where the recorder UI is. */
export type VoiceRecorderState = 'idle' | 'starting' | 'recording' | 'paused' | 'done' | 'blocked';

/** What Done hands back. */
export interface VoiceRecorderResult extends VoiceRecording {
  /** What was said, as given in `transcript` when Done was pressed. */
  transcript: string;
}

/** Visible strings. */
export interface VoiceRecorderLabels {
  dialog: string;
  idle: string;
  starting: string;
  recording: string;
  paused: string;
  done: string;
  blocked: string;
  blockedHelp: string;
  placeholder: string;
  start: string;
  pause: string;
  resume: string;
  stop: string;
  play: string;
  playing: string;
  cancel: string;
  finish: string;
  again: string;
}

const DEFAULT_LABELS: VoiceRecorderLabels = {
  dialog: 'Voice note',
  idle: 'Ready to record',
  starting: 'Starting the microphone…',
  recording: 'Listening…',
  paused: 'Paused',
  done: 'Recorded',
  blocked: 'The microphone is blocked',
  blockedHelp: 'Allow the microphone for this site in the browser settings, then try again.',
  placeholder: 'What you say shows here.',
  start: 'Start recording',
  pause: 'Pause',
  resume: 'Resume',
  stop: 'Stop',
  play: 'Play recording',
  playing: 'Pause playback',
  cancel: 'Cancel',
  finish: 'Done',
  again: 'Record again',
};

export interface VoiceRecorderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** The recorder. Defaults to `createMediaRecorder()`; nothing is recorded or requested until the user presses Start. */
  recorder?: VoiceRecorderEngine;
  /** Text recognized so far, from the host's speech recognition. Shown while recording and returned by Done. */
  transcript?: string;
  /** Start as soon as the card shows (the original opened already recording). Default false. */
  autoStart?: boolean;
  /** State to begin with, for static previews. The recorder is not touched until a button is pressed. */
  defaultState?: VoiceRecorderState;
  /** Seconds to begin with, for static previews. */
  defaultSeconds?: number;
  /** Cancel pressed or Escape. */
  onCancel?: () => void;
  /** Done pressed or Enter: the recording and the transcript. */
  onDone?: (result: VoiceRecorderResult) => void;
  /** The state changed. */
  onStateChange?: (state: VoiceRecorderState) => void;
  /** Draw as a card in the flow (border, small shadow) instead of a floating dialog. */
  inline?: boolean;
  /** Strings, English defaults. */
  labels?: Partial<VoiceRecorderLabels>;
  /** Slot under the buttons. */
  footer?: ReactNode;
}

const BARS = 28;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const noop = () => {};

/**
 * The voice note recorder (tasks/VoiceRec.jsx), as the body of a dialog: idle, recording with a level meter and timer,
 * paused, done with playback. The recorder is injected; the default is the browser one and it asks for the microphone
 * only after Start is pressed.
 */
export const VoiceRecorder = forwardRef<HTMLDivElement, VoiceRecorderProps>(function VoiceRecorder(
  {
    recorder,
    transcript = '',
    autoStart = false,
    defaultState = 'idle',
    defaultSeconds = 0,
    onCancel,
    onDone,
    onStateChange,
    inline = false,
    labels: labelsProp,
    footer,
    className,
    onKeyDown,
    ...rest
  },
  ref,
) {
  const labels = { ...DEFAULT_LABELS, ...labelsProp };
  const own = useRef<VoiceRecorderEngine | null>(null);
  const engine = useMemo(() => {
    if (recorder) return recorder;
    own.current ??= createMediaRecorder();
    return own.current;
  }, [recorder]);
  const [state, setStateRaw] = useState<VoiceRecorderState>(defaultState);
  const [seconds, setSeconds] = useState(defaultSeconds);
  const [levels, setLevels] = useState<number[]>(() => Array.from({ length: BARS }, () => 0));
  const [result, setResult] = useState<VoiceRecording | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const clock = useRef({ since: 0, accum: defaultSeconds * 1000 });
  const stateRef = useRef(state);
  const setState = (s: VoiceRecorderState) => {
    stateRef.current = s;
    setStateRaw(s);
    onStateChange?.(s);
  };

  // level meter and chunks, only while a recording is live
  useEffect(() => {
    if (state !== 'recording') return;
    return engine.onLevel((lv) => setLevels((prev) => [...prev.slice(1), lv]));
  }, [engine, state]);

  // timer
  useEffect(() => {
    if (state !== 'recording') return;
    clock.current.since = Date.now();
    const iv = setInterval(
      () => setSeconds(Math.floor((clock.current.accum + Date.now() - clock.current.since) / 1000)),
      250,
    );
    return () => {
      clearInterval(iv);
      clock.current.accum += Date.now() - clock.current.since;
    };
  }, [state]);

  const start = async () => {
    setState('starting');
    setSeconds(0);
    clock.current.accum = 0;
    setResult(null);
    setLevels(Array.from({ length: BARS }, () => 0));
    try {
      await engine.start();
      if (stateRef.current === 'starting') setState('recording');
    } catch {
      setState('blocked');
    }
  };
  const stop = async (): Promise<VoiceRecording> => {
    const r = await engine.stop();
    setResult(r);
    setSeconds(r.seconds || Math.floor(clock.current.accum / 1000));
    return r;
  };
  const toDone = async () => {
    await stop();
    setState('done');
  };
  const finish = async () => {
    const r = result ?? (await stop());
    onDone?.({ ...r, transcript });
  };
  const cancel = () => {
    audio.current?.pause();
    if (stateRef.current === 'recording' || stateRef.current === 'paused') void engine.stop().catch(noop);
    onCancel?.();
  };

  useEffect(() => {
    if (autoStart) void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // release the microphone when the card goes away while recording
  useEffect(
    () => () => {
      if (stateRef.current === 'recording' || stateRef.current === 'paused' || stateRef.current === 'starting')
        void engine.stop().catch(noop);
      own.current?.dispose?.();
    },
    [engine],
  );

  // playback of the finished recording
  const url = useMemo(
    () => (result?.blob && typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(result.blob) : null),
    [result],
  );
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url]);
  useEffect(() => {
    if (!url) return;
    const a = new Audio(url);
    audio.current = a;
    const onTime = () => setProgress(a.duration ? a.currentTime / a.duration : 0);
    const onEnd = () => {
      setPlaying(false);
      setProgress(0);
    };
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('ended', onEnd);
    return () => {
      a.pause();
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('ended', onEnd);
      audio.current = null;
      setPlaying(false);
    };
  }, [url]);
  const togglePlay = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) void a.play().then(() => setPlaying(true), noop);
    else {
      a.pause();
      setPlaying(false);
    }
  };

  const live = state === 'recording';
  const title =
    labels[
      state === 'idle'
        ? 'idle'
        : state === 'starting'
          ? 'starting'
          : state === 'recording'
            ? 'recording'
            : state === 'paused'
              ? 'paused'
              : state === 'done'
                ? 'done'
                : 'blocked'
    ];
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      cancel();
    } else if (
      e.key === 'Enter' &&
      !(e.target as HTMLElement).closest('button') &&
      (state === 'recording' || state === 'paused' || state === 'done')
    ) {
      e.preventDefault();
      void finish();
    }
  };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={labels.dialog}
      aria-modal={inline ? undefined : true}
      data-jk="voice-recorder"
      data-state={state}
      data-inline={inline ? 'true' : undefined}
      className={cx('jk-voice', className)}
      onKeyDown={keys}
      {...rest}
    >
      <span className="jk-voice-dot" data-live={live ? 'true' : undefined} aria-hidden />
      <b className="jk-voice-title" role="status">
        {title}
      </b>
      {state !== 'blocked' && (
        <div className="jk-voice-meter" aria-hidden data-jk-part="meter">
          {levels.map((lv, i) => (
            <i key={i} style={{ height: live || state === 'paused' ? 6 + Math.round(lv * 34) : 6 }} />
          ))}
        </div>
      )}
      <span className="jk-voice-time" data-jk-part="timer" aria-label={`${seconds} seconds`}>
        {fmt(seconds)}
      </span>
      {state === 'done' && (
        <>
          <div className="jk-voice-bar" aria-hidden>
            <i style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <button
            type="button"
            className="jk-voice-play focus-ring"
            onClick={togglePlay}
            disabled={!url}
            aria-label={playing ? labels.playing : labels.play}
          >
            {playing ? <IconPause size={18} /> : <IconPlay size={18} />}
          </button>
        </>
      )}
      {state === 'blocked' ? (
        <small className="text-[13px] text-[color:var(--mute)]">{labels.blockedHelp}</small>
      ) : (
        <p className="jk-voice-said" data-jk-part="transcript">
          {transcript || <span>{labels.placeholder}</span>}
        </p>
      )}
      {(state === 'recording' || state === 'paused') && (
        <div className="flex items-center gap-3" data-jk-part="controls">
          <IconButton
            label={state === 'paused' ? labels.resume : labels.pause}
            variant="outline"
            size={44}
            onClick={() =>
              state === 'paused' ? (engine.resume(), setState('recording')) : (engine.pause(), setState('paused'))
            }
          >
            {state === 'paused' ? <IconMic size={18} /> : <IconPause size={18} />}
          </IconButton>
          <IconButton label={labels.stop} variant="outline" size={44} onClick={() => void toDone()}>
            <IconStop size={16} />
          </IconButton>
        </div>
      )}
      <div className="jk-voice-actions" data-jk-part="actions">
        <Button
          variant="outline"
          onClick={cancel}
          className="!h-[38px] !rounded-[10px] !px-4 !text-[14px] !font-semibold"
        >
          {labels.cancel}
        </Button>
        {(state === 'idle' || state === 'blocked') && (
          <Button
            variant="ink"
            onClick={() => void start()}
            icon={<IconMic size={16} />}
            className="!h-[38px] !rounded-[10px] !px-4 !text-[14px] !font-semibold"
          >
            {state === 'blocked' ? labels.again : labels.start}
          </Button>
        )}
        {state === 'done' && (
          <Button
            variant="outline"
            onClick={() => void start()}
            className="!h-[38px] !rounded-[10px] !px-4 !text-[14px] !font-semibold"
          >
            {labels.again}
          </Button>
        )}
        {(state === 'recording' || state === 'paused' || state === 'done') && (
          <Button
            variant="ink"
            onClick={() => void finish()}
            className="!h-[38px] !rounded-[10px] !px-4 !text-[14px] !font-semibold"
          >
            {labels.finish}
          </Button>
        )}
        {state === 'starting' && (
          <Button variant="ink" disabled className="!h-[38px] !rounded-[10px] !px-4 !text-[14px] !font-semibold">
            {labels.finish}
          </Button>
        )}
      </div>
      {footer}
    </div>
  );
});
