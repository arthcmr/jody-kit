// Widget actions. jody-app's host/actions.js `makeActions` gives renderers refresh, open, ask, approve, settings and
// connect (actions.js:114-129); the frame and menu add their own. The kit only reports them through one
// `onAction({ name, payload })` callback: dispatching stays in the app.
import type { FilesEntry, FilesView } from './FilesWidget';
import type { InboxThread } from './Inbox';

/** Payload per action name. */
export interface WidgetActionPayloads {
  // ---- host actions (host/actions.js) ----
  /** Refresh the widget's data (`widget.refresh`, force). */
  refresh: undefined;
  /** Open a URL; `split` when Cmd or Ctrl was held (open beside Jody). Only safe URLs are reported. */
  open: { url: string; split?: boolean };
  /** Ask Jody (the brief's "Yes"). */
  ask: { text: string };
  /** Approve a pending tool action. */
  approve: { actionId: string };
  /** Open the widget's settings. */
  settings: undefined;
  /** Connect a missing source (Google sign-in or grant). */
  connect: { missing?: string };
  // ---- frame and menu ----
  /** Open the details panel (WidgetMenu Details). */
  details: undefined;
  /** Dock the window to a sidebar. */
  dock: { side: 'left' | 'right' };
  /** Float a docked window back on the board. */
  float: undefined;
  /** Remove the widget. */
  remove: undefined;
  /** Fold or open the window. */
  fold: { folded: boolean };
  /** Rename the widget. */
  rename: { title: string };
  /** Open a tab of the window. */
  tab: { id: string };
  // ---- renderers ----
  /** Files view switch. */
  view: { view: FilesView };
  /** Checklist row toggled. */
  toggle: { id: string; done: boolean };
  /** Inbox "Put on board". */
  putOnBoard: { thread: InboxThread };
  /** Inbox "Reply with Jody". */
  replyWithJody: { thread: InboxThread };
  /** Inbox "+": the user wants to connect another mailbox. */
  addAccount: undefined;
  /** Inbox "Reconnect" on a signed-out account. */
  reconnect: { account: string };
  /** A file entry opened; `split` when Cmd or Ctrl was held. */
  openFile: { entry: FilesEntry; split: boolean };
  /** Files dropped from the computer onto the Files widget. */
  dropFiles: { files: File[] };
}

/** Every action name. */
export type WidgetActionName = keyof WidgetActionPayloads;

/** One reported action. */
export type WidgetAction = { [K in WidgetActionName]: { name: K; payload: WidgetActionPayloads[K] } }[WidgetActionName];

/** Called with every action. */
export type WidgetActionHandler = (action: WidgetAction) => void;

/** The actions jody-app's host owns (host/actions.js makeActions). */
export const HOST_ACTIONS = [
  'refresh',
  'open',
  'ask',
  'approve',
  'settings',
  'connect',
] as const satisfies readonly WidgetActionName[];

/** Builds a typed action. */
export const widgetAction = <K extends WidgetActionName>(name: K, payload: WidgetActionPayloads[K]): WidgetAction =>
  ({ name, payload }) as WidgetAction;

/** What the source asks Google for, by connector (actions.js:48-52). */
export const SOURCE_ASK: Readonly<Record<string, { label: string; why: string }>> = {
  gmail: { label: 'Allow Gmail access', why: 'Jody reads your mail to flag what matters. It never sends.' },
  gcal: { label: 'Allow Calendar access', why: 'Jody reads your calendar to show what is coming up.' },
  gdrive: { label: 'Allow Drive access', why: 'Jody finds the files that matter today, and asks before changing any.' },
};

/** Google's "not allowed yet" reasons, which get no "Google said" line (WidgetFrame.jsx:81). */
export const NOT_YET_REASON = /not granted|not have this access|sign in to jody|not signed in/i;
