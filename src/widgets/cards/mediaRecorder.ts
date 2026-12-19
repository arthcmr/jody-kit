// The browser implementation of the VoiceRecorder engine. It uses getUserMedia, MediaRecorder and an AnalyserNode, and
// nothing runs until `start()` is called: no permission prompt, no stream, no timers at import or at creation time.

/** What a finished recording holds. */
export interface VoiceRecording {
  /** The audio, or null when nothing was captured. */
  blob: Blob | null;
  /** Length in whole seconds (at least 1 when something was recorded). */
  seconds: number;
  /** MIME type of the blob. */
  mimeType?: string;
}

/** The recorder the VoiceRecorder UI drives. Inject your own (a native bridge, a test double) or use `createMediaRecorder()`. */
export interface VoiceRecorderEngine {
  /** Ask for the microphone and start. Rejects when it is blocked or missing. */
  start(): Promise<void>;
  /** Stop, release the microphone and return what was recorded. */
  stop(): Promise<VoiceRecording>;
  /** Pause without releasing the microphone. */
  pause(): void;
  /** Continue after `pause`. */
  resume(): void;
  /** Listen to the input level, 0 to 1, about 15 times a second while recording. Returns the unsubscribe function. */
  onLevel(listener: (level: number) => void): () => void;
  /** Listen to audio chunks as they arrive (every 250 ms). Returns the unsubscribe function. */
  onData(listener: (chunk: Blob) => void): () => void;
  /** Release everything. Safe to call twice. */
  dispose?(): void;
}

/** Options of {@link createMediaRecorder}. */
export interface MediaRecorderOptions {
  /** MIME types to try, in order. Defaults to webm opus, webm and mp4. */
  mimeTypes?: string[];
  /** Chunk length in ms. Defaults to 250. */
  timeslice?: number;
  /** Microphone constraints. Defaults to `{ audio: true }`. */
  constraints?: MediaStreamConstraints;
}

const DEFAULT_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];

/**
 * The default engine: `navigator.mediaDevices.getUserMedia` plus `MediaRecorder`, with a level meter from an
 * `AnalyserNode`. Nothing is requested before `start()`, which the UI calls only when the user presses the button.
 */
export function createMediaRecorder(options: MediaRecorderOptions = {}): VoiceRecorderEngine {
  const { mimeTypes = DEFAULT_TYPES, timeslice = 250, constraints = { audio: true } } = options;
  const levelListeners = new Set<(level: number) => void>();
  const dataListeners = new Set<(chunk: Blob) => void>();
  let stream: MediaStream | null = null;
  let rec: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let ctx: AudioContext | null = null;
  let meter: ReturnType<typeof setInterval> | undefined;
  let t0 = 0;
  let pausedAt = 0;
  let pausedTotal = 0;

  const release = () => {
    clearInterval(meter);
    meter = undefined;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    void ctx?.close().catch(() => {});
    ctx = null;
  };

  return {
    async start() {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === 'undefined'
      ) {
        throw new Error('This browser cannot record audio');
      }
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      const type = mimeTypes.find((t) => MediaRecorder.isTypeSupported?.(t));
      chunks = [];
      rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      rec.ondataavailable = (e) => {
        if (!e.data?.size) return;
        chunks.push(e.data);
        dataListeners.forEach((l) => l(e.data));
      };
      rec.start(timeslice);
      t0 = Date.now();
      pausedTotal = 0;
      const AC =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        ctx = new AC();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        meter = setInterval(() => {
          analyser.getByteTimeDomainData(buf);
          let peak = 0;
          for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
          const level = Math.min(1, peak / 64);
          levelListeners.forEach((l) => l(level));
        }, 66);
      }
    },
    stop() {
      return new Promise<VoiceRecording>((resolve) => {
        const finish = (blob: Blob | null) => {
          const live = Math.max(0, (pausedAt || Date.now()) - t0 - pausedTotal);
          const seconds = blob ? Math.max(1, Math.round(live / 1000)) : 0;
          const mimeType = rec?.mimeType || blob?.type || undefined;
          release();
          rec = null;
          pausedAt = 0;
          resolve({ blob, seconds, mimeType });
        };
        if (!rec || rec.state === 'inactive') return finish(null);
        const r = rec;
        r.onstop = () => finish(chunks.length ? new Blob(chunks, { type: r.mimeType || 'audio/webm' }) : null);
        r.stop();
      });
    },
    pause() {
      if (rec?.state === 'recording') {
        rec.pause();
        pausedAt = Date.now();
      }
    },
    resume() {
      if (rec?.state === 'paused') {
        rec.resume();
        pausedTotal += Date.now() - pausedAt;
        pausedAt = 0;
      }
    },
    onLevel(l) {
      levelListeners.add(l);
      return () => void levelListeners.delete(l);
    },
    onData(l) {
      dataListeners.add(l);
      return () => void dataListeners.delete(l);
    },
    dispose() {
      if (rec && rec.state !== 'inactive') {
        rec.onstop = null;
        try {
          rec.stop();
        } catch {
          /* already stopped */
        }
      }
      rec = null;
      release();
      levelListeners.clear();
      dataListeners.clear();
    },
  };
}
