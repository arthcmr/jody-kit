import type { ReactNode } from 'react';
import { Lightbox } from '../../overlays/Lightbox';
import type { LightboxLabels } from '../../overlays/Lightbox';
import { KIND_ICON } from './kindIcons';
import { fmtSize } from './kinds';
import type { MediaData, ModelRenderProps } from './types';

export interface MediaLightboxProps {
  /** The media card's data. */
  data: MediaData;
  /** Shown while true. */
  open: boolean;
  /** Close button, Escape and a press on the backdrop. */
  onClose: () => void;
  /** Shows a previous button (a gallery of the board's files). */
  onPrev?: () => void;
  /** Shows a next button. */
  onNext?: () => void;
  /** Buttons before the close button; use `LightboxButton`. */
  actions?: ReactNode;
  /** Draws a 3D model (as on the card). */
  renderModel?: (p: ModelRenderProps) => ReactNode;
  /** Text for a file the viewer cannot show (default `This kind of file can't be shown here.`). */
  unsupported?: string;
  /** Lightbox strings. */
  labels?: LightboxLabels;
  /** Lowest z-index. */
  floor?: number;
}

/** The kit Lightbox wired to a media card's file: image, video, audio, PDF or model in the body, name and size in the bar. */
export function MediaLightbox({
  data,
  open,
  onClose,
  onPrev,
  onNext,
  actions,
  renderModel,
  unsupported = "This kind of file can't be shown here.",
  labels,
  floor,
}: MediaLightboxProps) {
  const Icon = KIND_ICON[data.kind];
  const url = data.url ?? undefined;
  const subtitle = [data.title && data.title !== data.name ? data.name : null, data.size ? fmtSize(data.size) : null]
    .filter(Boolean)
    .join(' · ');
  const common = {
    open,
    onClose,
    onPrev,
    onNext,
    actions,
    labels,
    floor,
    title: data.title || data.name,
    subtitle: subtitle || undefined,
    icon: <Icon size={18} />,
  };
  if (data.kind === 'image' && url) return <Lightbox {...common} src={url} alt={data.name} />;
  let body: ReactNode;
  if ((data.kind === 'video' || data.kind === 'recording') && url)
    body = (
      <video
        src={url}
        poster={data.thumb}
        controls
        autoPlay
        className="max-h-full max-w-full rounded-[10px] bg-black"
      />
    );
  else if (data.kind === 'audio' && url) body = <audio src={url} controls autoPlay className="w-full max-w-[640px]" />;
  else if (data.kind === 'pdf' && url)
    body = <iframe src={url} title={data.name} className="min-h-0 w-full flex-1 border-0" />;
  else if (data.kind === 'model' && url && renderModel)
    body = <div className="h-full w-full">{renderModel({ url, name: data.name, active: true })}</div>;
  else body = <p className="m-0 text-[14px] text-[color:var(--mute)]">{unsupported}</p>;
  return <Lightbox {...common}>{body}</Lightbox>;
}
