/** Copy of the Slack card's reply area. Every field has an English default. */
export interface SlackLabels {
  /** Row button that opens the thread. Default "Reply". */
  reply?: string;
  /** Row button. Default "Put on board". */
  putOnBoard?: string;
  /** Row link. Default "Open in Slack". */
  openInSlack?: string;
  /** Under a row you already answered. Default "You replied". */
  youReplied?: string;
  /** Screen-reader text of the unread dot. Default "(unread)". */
  unread?: string;
  /** Bold word in the thread bar. Default "Thread". */
  thread?: string;
  /** Name and title of the thread's close button. Default "Close the thread". */
  closeThread?: string;
  /** Name of the actions under the bar. Default "Message actions". */
  actions?: string;
  /** Name of the sender of the sent message. Default "You". */
  you?: string;
  /** Rule above the sent message. Default "1 reply". */
  oneReply?: string;
  /** Placeholder of a channel reply. Default "Reply…". */
  placeholder?: string;
  /** Placeholder of a direct message; `{name}` is the person. Default "Message {name}". */
  dmPlaceholder?: string;
  /** Accessible name of the message box; `{name}` is the person. Default "Reply to {name}". */
  boxLabel?: string;
  /** Accessible name of the box while Jody types. Default "Jody is typing a draft". */
  typingBox?: string;
  /** Jody button with an empty box. Default "Draft". */
  draft?: string;
  /** Jody button with text in the box. Default "Polish". */
  polish?: string;
  /** Jody button while the draft is coming. Default "Drafting…". */
  drafting?: string;
  /** Title of the Draft button. Default "Jody drafts a reply". */
  draftTitle?: string;
  /** Title of the Polish button. Default "Jody polishes what you wrote". */
  polishTitle?: string;
  /** Accessible name of the Draft button. Default "Jody, draft a reply". */
  draftAria?: string;
  /** Accessible name of the Polish button. Default "Jody, polish it". */
  polishAria?: string;
  /** Accessible name of the send button. Default "Send now". */
  send?: string;
  /** Title of the send button. Default "Sends it to Slack as you". */
  sendTitle?: string;
  /** Bold name in the typing line. Default "Jody". */
  jody?: string;
  /** Rest of the typing line. Default "is typing…". */
  isTyping?: string;
  /** Line while sending. Default "Sending…". */
  sending?: string;
  /** Key name in the hint. Default "Enter". */
  hintEnter?: string;
  /** Default "to send". */
  hintSend?: string;
  /** Key name in the hint. Default "Shift + Enter". */
  hintShift?: string;
  /** Default "for a new line". */
  hintNewLine?: string;
  /** Shown when drafting fails without a message. Default "Could not draft it". */
  draftFailed?: string;
  /** Shown when sending fails without a message. Default "Not sent". */
  sendFailed?: string;
}

/** English defaults of `SlackLabels`. */
export const SLACK_LABELS: Required<SlackLabels> = {
  reply: 'Reply',
  putOnBoard: 'Put on board',
  openInSlack: 'Open in Slack',
  youReplied: 'You replied',
  unread: '(unread)',
  thread: 'Thread',
  closeThread: 'Close the thread',
  actions: 'Message actions',
  you: 'You',
  oneReply: '1 reply',
  placeholder: 'Reply…',
  dmPlaceholder: 'Message {name}',
  boxLabel: 'Reply to {name}',
  typingBox: 'Jody is typing a draft',
  draft: 'Draft',
  polish: 'Polish',
  drafting: 'Drafting…',
  draftTitle: 'Jody drafts a reply',
  polishTitle: 'Jody polishes what you wrote',
  draftAria: 'Jody, draft a reply',
  polishAria: 'Jody, polish it',
  send: 'Send now',
  sendTitle: 'Sends it to Slack as you',
  jody: 'Jody',
  isTyping: 'is typing…',
  sending: 'Sending…',
  hintEnter: 'Enter',
  hintSend: 'to send',
  hintShift: 'Shift + Enter',
  hintNewLine: 'for a new line',
  draftFailed: 'Could not draft it',
  sendFailed: 'Not sent',
};
