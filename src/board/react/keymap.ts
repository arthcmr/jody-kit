// The board's keymap as data (docs/04 section 8). Every board shortcut of jody-app newtab/keyboard.js plus the kit's
// additions. Apps extend or override it through the `keymap` prop. `mod` is Cmd on macOS and Ctrl elsewhere (either
// matches). Keys are `KeyboardEvent.key` values, case-insensitive for letters; `code:` matches `KeyboardEvent.code`.

export interface KeyBinding {
  /** One or more chords: 'mod+z', 'shift+mod+z', 'alt+ArrowLeft', 'code:Digit0', 'shift+code:Digit1'. */
  keys: string | readonly string[];
  /** Action name, run through `runtime.run(action)`. */
  action: string;
  /** Shown in menus (for example "⌘D"). */
  hint?: string;
  /** Also handle when nothing is selected (default true). */
  always?: boolean;
}

/** Board shortcuts. Order matters: the first match wins. */
export const DEFAULT_KEYMAP: readonly KeyBinding[] = [
  // undo and redo (keyboard.js)
  { keys: ['shift+mod+z', 'mod+y'], action: 'redo', hint: '⇧⌘Z' },
  { keys: 'mod+z', action: 'undo', hint: '⌘Z' },
  // clipboard (tasks/paste.js wiring in jody-app; the kit's default is in memory)
  { keys: 'mod+c', action: 'copy', hint: '⌘C' },
  { keys: 'mod+x', action: 'cut', hint: '⌘X' },
  { keys: 'mod+v', action: 'paste', hint: '⌘V' },
  // kit additions
  { keys: 'mod+a', action: 'selectAll', hint: '⌘A' },
  { keys: 'mod+d', action: 'duplicate', hint: '⌘D' },
  { keys: 'shift+mod+g', action: 'unlink', hint: '⇧⌘G' },
  { keys: 'mod+g', action: 'link', hint: '⌘G' },
  { keys: ['mod+=', 'mod++', 'shift+mod+='], action: 'zoomIn', hint: '⌘+' },
  { keys: ['mod+-', 'mod+_'], action: 'zoomOut', hint: '⌘−' },
  { keys: ['mod+code:Digit0', 'code:Digit0', 'code:Numpad0', 'shift+code:Digit0'], action: 'zoom100', hint: '0' },
  { keys: 'shift+code:Digit1', action: 'fit', hint: '⇧1' },
  // D-62: Alt+Cmd+S puts the selection in a section
  { keys: 'alt+mod+code:KeyS', action: 'wrapInSection', hint: '⌥⌘S' },
  // focus and nudge
  { keys: 'Tab', action: 'focusNext' },
  { keys: 'shift+Tab', action: 'focusPrev' },
  { keys: 'ArrowLeft', action: 'nudgeLeft' },
  { keys: 'ArrowRight', action: 'nudgeRight' },
  { keys: 'ArrowUp', action: 'nudgeUp' },
  { keys: 'ArrowDown', action: 'nudgeDown' },
  { keys: 'shift+ArrowLeft', action: 'nudgeLeftFar' },
  { keys: 'shift+ArrowRight', action: 'nudgeRightFar' },
  { keys: 'shift+ArrowUp', action: 'nudgeUpFar' },
  { keys: 'shift+ArrowDown', action: 'nudgeDownFar' },
  { keys: 'alt+ArrowLeft', action: 'narrower' },
  { keys: 'alt+ArrowRight', action: 'wider' },
  { keys: 'alt+ArrowUp', action: 'shorter' },
  { keys: 'alt+ArrowDown', action: 'taller' },
  // context menu
  { keys: ['ContextMenu', 'shift+F10'], action: 'contextMenu', hint: '⇧F10' },
  // keyboard.js single keys that concern the board
  { keys: 'shift+code:KeyS', action: 'sectionTool', hint: '⇧S' },
  { keys: 'shift+code:KeyG', action: 'toggleGuides', hint: '⇧G' },
  { keys: 'code:KeyS', action: 'toggleAllFolds', hint: 'S' },
  // D-95, D-114: E over a card (else the one selected card) folds or opens it. A note with steps folds or opens its
  // steps (on a step, its note's); a card that folds (caps.fold) folds itself; anything else is left alone
  { keys: 'code:KeyE', action: 'fold', hint: 'E' },
  { keys: 'code:KeyN', action: 'newSticky', hint: 'N' },
  { keys: 'code:KeyT', action: 'newText', hint: 'T' },
  // D-106: C centres the card under the pointer (a linked card brings its group), else the selection
  { keys: 'code:KeyC', action: 'center', hint: 'C' },
  { keys: 'code:KeyV', action: 'tool:select', hint: 'V' },
  { keys: 'code:KeyH', action: 'tool:pan', hint: 'H' },
  { keys: 'code:KeyD', action: 'tool:draw', hint: 'D' },
  { keys: 'Enter', action: 'enter', hint: 'Enter' },
  { keys: ['Delete', 'Backspace'], action: 'delete', hint: '⌫' },
  { keys: 'Escape', action: 'escape', hint: 'Esc' },
];

interface Chord {
  mod: boolean;
  shift: boolean;
  alt: boolean;
  key: string | null;
  code: string | null;
}

/** Parse 'shift+mod+z' into a chord. Pure. */
export function parseChord(s: string): Chord {
  const parts = s.split('+');
  // a trailing '+' means the plus key itself ('mod++')
  const last = s.endsWith('++') ? '+' : parts[parts.length - 1]!;
  const mods = s.endsWith('++') ? parts.slice(0, -2) : parts.slice(0, -1);
  const c: Chord = {
    mod: mods.includes('mod') || mods.includes('meta') || mods.includes('ctrl'),
    shift: mods.includes('shift'),
    alt: mods.includes('alt'),
    key: last.startsWith('code:') ? null : last,
    code: last.startsWith('code:') ? last.slice(5) : null,
  };
  return c;
}

export interface KeyLike {
  key: string;
  code?: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

/** Does the event match the chord? Modifiers must match exactly ('mod' is Cmd or Ctrl). */
export function matchChord(e: KeyLike, chord: string): boolean {
  const c = parseChord(chord);
  const mod = !!(e.metaKey || e.ctrlKey);
  if (c.mod !== mod || c.alt !== !!e.altKey) return false;
  if (c.code) return c.shift === !!e.shiftKey && e.code === c.code;
  const k = c.key!;
  // shifted symbols ('+', '_', '?') arrive with shift: only letters and named keys check shift strictly
  const strictShift = k.length > 1 || /[a-z]/i.test(k);
  if (strictShift && c.shift !== !!e.shiftKey) return false;
  if (!strictShift && c.shift && !e.shiftKey) return false;
  return k.length === 1 ? e.key.toLowerCase() === k.toLowerCase() : e.key === k;
}

/** The first binding the event matches, or null. */
export function matchKey(e: KeyLike, keymap: readonly KeyBinding[]): KeyBinding | null {
  for (const b of keymap) {
    const list = typeof b.keys === 'string' ? [b.keys] : b.keys;
    if (list.some((k) => matchChord(e, k))) return b;
  }
  return null;
}

/** The hint for an action from a keymap, for menus. */
export function hintFor(action: string, keymap: readonly KeyBinding[]): string | undefined {
  return keymap.find((b) => b.action === action)?.hint;
}

/**
 * A tooltip with its key hint: one space between them ('Fold E'). Without a hint, the label alone. (The app writes two
 * spaces in its fold titles; that is a typo and not ported.)
 */
export const withHint = (label: string, hint?: string): string => (hint ? `${label} ${hint}` : label);

/** True when the key event comes from a text field, an editable element or a part that owns its keys. */
export function isTyping(e: { target: EventTarget | null }): boolean {
  const t = e.target as HTMLElement | null;
  if (!t || typeof t.closest !== 'function') return false;
  const tag = t.tagName;
  return (
    tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable || !!t.closest('[data-typing]')
  );
}
