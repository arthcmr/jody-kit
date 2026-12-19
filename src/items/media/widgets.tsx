import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { File as FileIcon, FileText, Globe, Music2, Type, type LucideIcon } from 'lucide-react';
import { card, media, parityCapsFor } from '../../board/core/model';
import type { Capabilities, Item } from '../../board/core/types';
import { defineWidget, type AnyWidgetDef, type BoardWidgetDef, type WidgetIcon } from '../../board/react/defs';
import { DocCard } from './DocCard';
import { MediaCard, type MediaCardProps } from './MediaCard';
import { PlayerCard } from './PlayerCard';
import { PromptNode, type PromptNodeProps } from './PromptNode';
import { WebWindow, type WebWindowProps } from './WebWindow';
import { cardSize } from './kinds';
import { WEB_SIZE } from './devices';
import { PLAYER } from './player';
import { sampleDoc, sampleEdge, sampleMedia, samplePlayer, samplePrompt, sampleWeb, type SampleSeed } from './samples';
import type { DocItem, EdgeItem, MediaItem, ModelRenderProps, PlayerItem, PromptItem, WebItem } from './types';
import type { PromptVar } from './vars';

const icon =
  (I: LucideIcon): WidgetIcon =>
  (p) => <I {...p} />;

/**
 * What the app wires into the media widgets. Everything is optional; with none the cards render their data and the
 * interactive parts stay inert (no run, no navigation, no remote frame).
 */
export interface MediaWidgetContext {
  /** Draws a 3D model on a media card (see `jody-kit/media/model`). */
  renderModel?: (p: ModelRenderProps) => ReactNode;
  /** Double-click on a media card (not a model). */
  onOpenMedia?: (item: MediaItem) => void;
  /** Open the kit Lightbox from a media card's double-click. */
  lightbox?: boolean;
  /** Press on a media or prompt card's connector port. */
  onConnectStart?: (e: ReactPointerEvent<HTMLSpanElement>, item: MediaItem | PromptItem) => void;
  /** Extra props for every media card (labels, recording callbacks). */
  mediaProps?: Partial<Omit<MediaCardProps, 'item' | 'api'>>;
  /** The embed address of a player card. Default: none, so nothing remote renders. */
  playerSrc?: (item: PlayerItem) => string;
  /** True while a player is being deleted or sits in the Archive (D-122): its frame is dropped so playback stops. */
  playerStopped?: (item: PlayerItem) => boolean;
  /** Draws a player's frame instead of the default iframe. */
  renderPlayerFrame?: (src: string) => ReactNode;
  /** The variables of a prompt card with their values. */
  promptVars?: (item: PromptItem) => PromptVar[];
  /** Extra props for every prompt card (`models`, `onRun`, `onChunk`, ...). */
  promptProps?: Partial<Omit<PromptNodeProps, 'item' | 'api' | 'vars' | 'onConnectStart'>>;
  /** Extra props for every web window (`state`, `onNavigate`, `renderFrame`, ...). */
  webProps?: (item: WebItem) => Partial<Omit<WebWindowProps, 'item' | 'api'>>;
}

const MEDIA_MIN = { w: 160, h: 120 };

/** Capabilities of a media card by kind: images and videos keep their aspect; audio does not link. */
export function mediaCaps(item: MediaItem): Capabilities {
  const kind = item.data.kind;
  if (kind === 'audio')
    return { move: true, resize: { min: MEDIA_MIN, aspect: 'free', sides: 'all' }, dock: {}, corner: { radius: 20 } };
  const keep = kind === 'image' || kind === 'video' || kind === 'recording';
  return media({ aspect: keep ? 'keep' : 'free', min: MEDIA_MIN, corner: { radius: 20 } });
}

/** The media widget declarations: media, player, prompt, web, doc and edge. `ctx` wires the app's callbacks in. */
export function createMediaWidgets(ctx: MediaWidgetContext = {}): MediaWidgetDef[] {
  const mediaDef = defineWidget<MediaItem>({
    type: 'media',
    title: 'File',
    icon: icon(FileIcon),
    category: 'media',
    render: ({ item, api }) => (
      <MediaCard
        item={item}
        api={api}
        renderModel={ctx.renderModel}
        onOpen={ctx.onOpenMedia}
        lightbox={ctx.lightbox}
        onConnectStart={ctx.onConnectStart as MediaCardProps['onConnectStart']}
        {...ctx.mediaProps}
      />
    ),
    caps: mediaCaps,
    parityCaps: parityCapsFor('media') as (item: MediaItem) => Capabilities,
    kinds: (item) => ['card', 'media', item.data.kind],
    create: (at) => ({ x: at.x, y: at.y, ...cardSize('file'), data: { kind: 'file', name: 'File' } }),
  });
  const playerDef = defineWidget<PlayerItem>({
    type: 'player',
    title: 'Player',
    icon: icon(Music2),
    category: 'media',
    render: ({ item }) => {
      const src = ctx.playerSrc?.(item) || undefined;
      return (
        <PlayerCard item={item} src={src} stopped={ctx.playerStopped?.(item)} renderFrame={ctx.renderPlayerFrame} />
      );
    },
    caps: card({ min: { w: 260, h: 160 }, corner: { radius: 18 } }),
    parityCaps: parityCapsFor('player') as (item: PlayerItem) => Capabilities,
    kinds: () => ['card', 'player'],
    create: (at) => ({ x: at.x, y: at.y, w: PLAYER.w, h: PLAYER.h, data: { kind: 'spotify' } }),
  });
  const promptDef = defineWidget<PromptItem>({
    type: 'prompt',
    title: 'Text',
    icon: icon(Type),
    category: 'media',
    render: ({ item, api }) => (
      <PromptNode
        item={item}
        api={api}
        vars={ctx.promptVars?.(item)}
        onConnectStart={ctx.onConnectStart as PromptNodeProps['onConnectStart']}
        {...ctx.promptProps}
      />
    ),
    caps: card({ min: { w: 160, h: 72 }, ports: { sides: ['w', 'e'] }, corner: { radius: 22 } }),
    parityCaps: parityCapsFor('prompt') as (item: PromptItem) => Capabilities,
    kinds: () => ['card', 'prompt'],
    create: (at) => ({ x: at.x, y: at.y, w: 460, h: 360, data: { text: '' } }),
  });
  const webDef = defineWidget<WebItem>({
    type: 'web',
    title: 'Web page',
    icon: icon(Globe),
    category: 'media',
    render: ({ item, api }) => <WebWindow item={item} api={api} {...ctx.webProps?.(item)} />,
    caps: card({ min: { w: 300, h: 300 }, corner: { radius: 18 } }),
    parityCaps: parityCapsFor('web') as (item: WebItem) => Capabilities,
    kinds: () => ['card', 'web'],
    create: (at) => ({ x: at.x, y: at.y, ...WEB_SIZE, data: { fresh: true } }),
  });
  const docDef = defineWidget<DocItem>({
    type: 'doc',
    title: 'Document',
    icon: icon(FileText),
    category: 'media',
    render: ({ item, api }) => <DocCard item={item} selected={api.selected} />,
    caps: card({ min: { w: 260, h: 160 }, corner: { radius: 20 } }),
    parityCaps: parityCapsFor('doc') as (item: DocItem) => Capabilities,
    kinds: () => ['card', 'doc'],
    create: (at) => ({ x: at.x, y: at.y, w: 360, h: 420, data: { kind: 'markdown', title: 'Untitled', text: '' } }),
  });
  // lines and arrows are drawn by EdgeLayer, not as cards
  const edgeDef = defineWidget<EdgeItem>({
    type: 'edge',
    title: 'Connector',
    category: 'other',
    render: () => null,
    caps: { move: false, resize: false },
    parityCaps: parityCapsFor('edge') as (item: EdgeItem) => Capabilities,
    kinds: () => ['edge'],
  });
  return [
    withSample(mediaDef, sampleMedia),
    withSample(playerDef, samplePlayer),
    withSample(promptDef, samplePrompt),
    withSample(webDef, sampleWeb),
    withSample(docDef, sampleDoc),
    withSample(edgeDef, (seed) => sampleEdge(seed)),
  ] as MediaWidgetDef[];
}

/** A media widget declaration plus `sample(seed)`: a seeded, synthetic item of its type for a master board. */
export type MediaWidgetDef = AnyWidgetDef & { sample: (seed: SampleSeed) => Item };

function withSample<T extends Item>(
  def: BoardWidgetDef<T>,
  sample: (seed: SampleSeed) => T,
): BoardWidgetDef<T> & { sample: (seed: SampleSeed) => T } {
  return Object.assign(def, { sample });
}

/** The media widget declarations with no app callbacks wired in. */
export const mediaWidgets: MediaWidgetDef[] = createMediaWidgets();

/** Every media item definition (media, player, prompt, web, doc, edge), each with `sample(seed)`. */
export const mediaItems: MediaWidgetDef[] = mediaWidgets;
