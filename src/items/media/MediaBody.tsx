import { Suspense, useState, type CSSProperties, type ReactNode } from 'react';
import { File as FileIcon } from 'lucide-react';
import { AudioBody } from './AudioBody';
import { fileTint, mediaStatus } from './kinds';
import type { MediaData, ModelRenderProps } from './types';

/** Visible strings of a media card, with English defaults. */
export interface MediaCardLabels {
  /** File is on another device (default `This file is on the device it was added on.`). */
  missing?: string;
  /** The file could not be shown (default `This file could not be shown.`). */
  error?: string;
  /** Shown while a model loads (default `Loading the model…`). */
  modelLoading?: string;
  /** Shown for a model when no `renderModel` is given (default `3D preview is not available here.`). */
  modelUnavailable?: string;
  /** Accessible title of the PDF frame (default `PDF`). */
  pdf?: string;
  /** Hint on a PDF that is not selected on its own (default `Select it to scroll inside; double-click to open it big`). */
  pdfHint?: string;
  /** Audio play button (default `Play`). */
  play?: string;
  /** Audio pause button (default `Pause`). */
  pause?: string;
  /** Connector port name (default `Connect to a sticky`). */
  connect?: string;
  /** Connector port hint (default `Drag to a sticky, or to the board to write what you want done with it`). */
  connectHint?: string;
  /** Recording: copy button (default `Copy for AI`). */
  copyForAI?: string;
  /** Recording: download button (default `Download the video, contact sheet and summary`). */
  download?: string;
  /** Voice note with no transcript (default `No words came through. Play it back to hear it.`). */
  noWords?: string;
}

export const MEDIA_LABELS: Required<MediaCardLabels> = {
  missing: 'This file is on the device it was added on.',
  error: 'This file could not be shown.',
  modelLoading: 'Loading the model…',
  modelUnavailable: '3D preview is not available here.',
  pdf: 'PDF',
  pdfHint: 'Select it to scroll inside; double-click to open it big',
  play: 'Play',
  pause: 'Pause',
  connect: 'Connect to a sticky',
  connectHint: 'Drag to a sticky, or to the board to write what you want done with it',
  copyForAI: 'Copy for AI',
  download: 'Download the video, contact sheet and summary',
  noWords: 'No words came through. Play it back to hear it.',
};

const note = 'text-[12.5px] text-[color:var(--mute)]';

function Missing({ thumb, text }: { thumb?: string; text: string }) {
  return (
    <div
      data-jk-part="missing"
      className="relative grid h-full w-full place-items-center overflow-hidden rounded-[14px] bg-[color:var(--panel2)] text-center"
    >
      {thumb && (
        <img src={thumb} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" draggable={false} />
      )}
      <p className={`relative m-0 max-w-[240px] px-3 ${note}`}>{text}</p>
    </div>
  );
}

export interface MediaBodyProps {
  /** The card's data. */
  data: MediaData;
  /** True after a double-click on a model, or while a PDF is the only selected item: the pointer goes to the content. */
  active: boolean;
  /** Draws a 3D model; without it a model card shows a note. Lazy components are wrapped in Suspense here. */
  renderModel?: (p: ModelRenderProps) => ReactNode;
  /** Visible strings. */
  labels?: MediaCardLabels;
}

/** What fills a media card above its footer: the file in its kind's form, or a loading, missing or error state. */
export function MediaBody({ data, active, renderModel, labels }: MediaBodyProps) {
  const L = { ...MEDIA_LABELS, ...labels };
  const [broken, setBroken] = useState<string | null>(null);
  const status = mediaStatus(data);
  const url = data.url ?? undefined;
  if (status === 'loading')
    return (
      <div
        data-jk-part="loading"
        aria-busy="true"
        className="h-full w-full animate-pulse rounded-[14px] bg-[color:var(--panel2)]"
      />
    );
  if (status === 'missing') return <Missing thumb={data.thumb} text={L.missing} />;
  if (status === 'error' || (broken !== null && broken === url)) {
    return (
      <div
        data-jk-part="error"
        role="alert"
        className="grid h-full w-full place-items-center rounded-[14px] bg-[color:var(--panel2)] px-4 text-center"
      >
        <p className={`m-0 ${note}`}>{L.error}</p>
      </div>
    );
  }
  switch (data.kind) {
    case 'image':
      return (
        <img
          src={url}
          alt={data.name}
          draggable={false}
          onError={() => setBroken(url ?? '')}
          className="h-full w-full rounded-[14px] object-cover"
        />
      );
    case 'video':
    case 'recording':
      return (
        <video
          data-nodrag
          src={url}
          poster={data.thumb}
          controls
          preload="metadata"
          className="h-full w-full rounded-[14px] bg-black object-contain"
        />
      );
    case 'audio':
      return <AudioBody url={url} dur={data.dur} peaks={data.peaks} playLabel={L.play} pauseLabel={L.pause} />;
    case 'pdf':
      // D-115: the PDF viewer takes the pointer only while the card is the only selected item (the card passes `active`), so otherwise the board pans and drags over it
      return (
        <div className="relative h-full w-full overflow-hidden rounded-[14px] bg-white">
          {url && (
            <iframe
              src={`${url}#toolbar=0&navpanes=0&view=FitH`}
              title={L.pdf}
              className="h-full w-full border-0"
              loading="lazy"
            />
          )}
          {!active && <div className="absolute inset-0" title={L.pdfHint} />}
        </div>
      );
    case 'model':
      return renderModel && url ? (
        <Suspense
          fallback={
            <div className={`grid h-full w-full place-items-center rounded-[14px] bg-[color:var(--panel2)] ${note}`}>
              {L.modelLoading}
            </div>
          }
        >
          {renderModel({ url, name: data.name, active })}
        </Suspense>
      ) : (
        <div
          className={`grid h-full w-full place-items-center rounded-[14px] bg-[color:var(--panel2)] px-4 text-center ${note}`}
        >
          {L.modelUnavailable}
        </div>
      );
    default: {
      const tint = fileTint({ name: data.name, mime: data.mime });
      return (
        <div
          data-jk-part="file"
          className="jk-file-tile"
          data-tinted={tint ? '' : undefined}
          style={tint ? ({ '--jk-tint': tint } as CSSProperties) : undefined}
        >
          <FileIcon size={34} />
        </div>
      );
    }
  }
}
