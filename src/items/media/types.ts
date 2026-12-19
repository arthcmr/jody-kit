import type { Item } from '../../board/core/types';

/** What a media card shows. `recording` is a screen recording (a video with notes). */
export type MediaKind = 'image' | 'video' | 'audio' | 'pdf' | 'model' | 'file' | 'recording';

/** Load state of the file behind a media card. `missing` means the file lives on another device. */
export type MediaStatus = 'ready' | 'loading' | 'missing' | 'error';

/** `data` of a `media` item. URLs are made by the app (object URLs, signed URLs); nothing is fetched here. */
export type MediaData = {
  kind: MediaKind;
  /** File name, shown when there is no title. */
  name: string;
  /** Name shown in the footer (defaults to `name`). */
  title?: string;
  /** Where the file is. `undefined` while loading, `null` when it is not on this device. */
  url?: string | null;
  /** Explicit state; wins over what `url` implies. */
  status?: MediaStatus;
  /** Preview image (video poster, missing-file backdrop). */
  thumb?: string;
  mime?: string;
  /** Size in bytes. */
  size?: number;
  /** Duration in seconds (audio, video). */
  dur?: number;
  /** Pixel size of an image or video, for the card's aspect. */
  aw?: number;
  ah?: number;
  /** 56 waveform peaks, 0 to 1 (audio). */
  peaks?: number[];
  /** Number of marks on a recording. */
  marks?: number;
  /** Notes on a recording; shows the Copy for AI and Download buttons. */
  notes?: string;
  /** A voice note: the transcript shows under the player. */
  voice?: boolean;
  /** Transcript of a voice note. */
  text?: string;
  /** Bumps when the file is edited, so the app can refresh `url`. */
  rev?: number;
};
export type MediaItem = Item<MediaData>;

/** `data` of a `player` item (a music or video embed). */
export type PlayerData = {
  kind: 'spotify' | 'youtube';
  /** Spotify: `playlist/<id>`, `album/<id>`, `track/<id>`, `artist/<id>`, `show/<id>` or `episode/<id>`. */
  uri?: string;
  /** YouTube video id. */
  video?: string;
  /** Header label (default: Spotify or Lofi Girl). */
  label?: string;
};
export type PlayerItem = Item<PlayerData>;

/** How a variable chip reads: `both` is "Variable 1: value". */
export type VarDisplay = 'both' | 'source' | 'value';

/** `data` of a `prompt` item (the Text box that asks an LLM). */
export type PromptData = {
  /** Stored text; a chip is the token `{{var:<edge id>}}`. */
  text: string;
  title?: string;
  /** Id of the model the box runs on, one of the `models` prop. */
  model?: string;
  varDisplay?: VarDisplay;
  /** The last answer. */
  answer?: string;
  /** The last error, shown in the answer area. */
  error?: string;
  /** True while a run is going. */
  running?: boolean;
};
export type PromptItem = Item<PromptData>;

/** `data` of a `web` item (a live page in a browser-like window). */
export type WebData = {
  url?: string;
  /** Page title shown by the app, when it knows it. */
  title?: string;
  /** Device preset id from `DESKTOPS` or `MOBILES` (default `responsive`). */
  device?: string;
  /** Last desktop preset, restored by the Desktop switch. */
  devDesk?: string;
  /** Last mobile preset, restored by the Mobile switch. */
  devMob?: string;
  /** Bumps to reload the frame. */
  reload?: number;
  /** True for a window the user just added: focuses the address bar. */
  fresh?: boolean;
};
export type WebItem = Item<WebData>;

/** `data` of a `doc` item (a Markdown file or a skill). */
export type DocData = {
  kind?: 'markdown' | 'skill';
  title?: string;
  /** Short description (skills). */
  desc?: string;
  /** File name, shown when there is no description. */
  name?: string;
  /** Markdown source. */
  text?: string;
  /** Names of the other files that came with a skill. */
  files?: string[];
};
export type DocItem = Item<DocData>;

/** `data` of an `edge` item: a line between two cards, or an arrow pulled from a side. */
export type EdgeData = {
  from: string;
  to?: string | null;
  fs?: 'n' | 'e' | 's' | 'w';
  fa?: number;
  ts?: 'n' | 'e' | 's' | 'w';
  tx?: number;
  ty?: number;
};
export type EdgeItem = Item<EdgeData>;

/** What `renderModel` receives: the model file and whether the user has turned on dragging. */
export interface ModelRenderProps {
  /** URL of the model file. */
  url: string;
  /** File name; its extension picks the loader. */
  name: string;
  /** True after a double-click: a drag turns the model. */
  active: boolean;
}
