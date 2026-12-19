// Small keymap helpers: parse specs such as `n`, `?`, `mod+k`, `shift+s` and `g d` (a sequence), match them against
// keyboard events, and format them for display with Mac symbols (⌘ ⇧ ⌥ ⌃) or PC names (Ctrl, Shift, Alt).

/** One step of a hotkey. */
export interface HotkeyStep {
  /** Lower-cased `KeyboardEvent.key` (`k`, `?`, `escape`, `arrowup`, ` ` for space). */
  key: string;
  /** Command on Mac, Control elsewhere. */
  mod: boolean;
  /** Control as its own modifier (Mac only; elsewhere it equals `mod`). */
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
}

const ALIASES: Record<string, string> = {
  esc: 'escape',
  return: 'enter',
  del: 'delete',
  up: 'arrowup',
  down: 'arrowdown',
  left: 'arrowleft',
  right: 'arrowright',
  plus: '+',
  space: ' ',
  spacebar: ' ',
};

/** True on Apple platforms, where `mod` means Command. Pass a platform string to test other systems. */
export function isMacPlatform(platform?: string): boolean {
  const p =
    platform ??
    (typeof navigator === 'undefined'
      ? ''
      : (navigator as { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || '');
  return /mac|iphone|ipad|ipod/i.test(p);
}

function parseStep(spec: string): HotkeyStep {
  const step: HotkeyStep = { key: '', mod: false, ctrl: false, shift: false, alt: false };
  // "+" separates parts; a trailing "+" (or "++") is the plus key itself.
  const parts: string[] = [];
  let rest = spec;
  while (rest.length) {
    const i = rest.indexOf('+');
    if (i === -1) {
      parts.push(rest);
      break;
    }
    if (i === 0) {
      parts.push('+');
      rest = rest.slice(rest.startsWith('++') ? 2 : 1);
      continue;
    }
    parts.push(rest.slice(0, i));
    rest = rest.slice(i + 1);
    if (rest === '') parts.push('+');
  }
  for (const raw of parts) {
    const p = raw.toLowerCase();
    if (p === 'mod' || p === 'cmd' || p === 'command' || p === 'meta') step.mod = true;
    else if (p === 'ctrl' || p === 'control') step.ctrl = true;
    else if (p === 'shift') step.shift = true;
    else if (p === 'alt' || p === 'option' || p === 'opt') step.alt = true;
    else step.key = ALIASES[p] ?? p;
  }
  return step;
}

/** Parses `"mod+k"`, `"shift+s"`, `"g d"` (steps separated by spaces), `"?"`. A space key is written `space`. */
export function parseHotkey(spec: string): HotkeyStep[] {
  const t = spec.trim();
  return t ? t.split(/\s+/).map(parseStep) : [];
}

/** The event fields matchHotkey reads. */
export interface KeyEventLike {
  key: string;
  code?: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

const isSymbol = (key: string) => key.length === 1 && !/[a-z0-9]/i.test(key) && key !== ' ';

/**
 * True when the event matches a single-step hotkey (the first step of a spec). Shift is not compared for symbols that
 * need it on common layouts (`?`, `!`). Letters also match by `code`, so Alt+K on a Mac (which types ˚) still matches.
 */
export function matchHotkey(e: KeyEventLike, spec: string | HotkeyStep, opts: { mac?: boolean } = {}): boolean {
  const s = typeof spec === 'string' ? parseHotkey(spec)[0] : spec;
  if (!s || !s.key) return false;
  const mac = opts.mac ?? isMacPlatform();
  const wantMeta = mac ? s.mod : false;
  const wantCtrl = mac ? s.ctrl : s.mod || s.ctrl;
  if (e.metaKey !== wantMeta || e.ctrlKey !== wantCtrl || e.altKey !== s.alt) return false;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
  const byCode =
    e.code && /^Key[A-Z]$/.test(e.code)
      ? e.code.slice(3).toLowerCase()
      : e.code && /^Digit\d$/.test(e.code)
        ? e.code.slice(5)
        : null;
  const keyOk = key === s.key || byCode === s.key;
  if (!keyOk) return false;
  return isSymbol(s.key) || e.shiftKey === s.shift;
}

const MAC_MODS = { ctrl: '⌃', alt: '⌥', shift: '⇧', mod: '⌘' };
const PC_MODS = { ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift', mod: 'Ctrl' };
const NAMES: Record<string, [mac: string, pc: string]> = {
  escape: ['Esc', 'Esc'],
  enter: ['↩', 'Enter'],
  arrowup: ['↑', '↑'],
  arrowdown: ['↓', '↓'],
  arrowleft: ['←', '←'],
  arrowright: ['→', '→'],
  backspace: ['⌫', 'Backspace'],
  delete: ['⌦', 'Del'],
  tab: ['⇥', 'Tab'],
  ' ': ['Space', 'Space'],
  pageup: ['PgUp', 'PgUp'],
  pagedown: ['PgDn', 'PgDn'],
  home: ['Home', 'Home'],
  end: ['End', 'End'],
};

/** Display parts of each step: `[["⌘", "K"]]` on Mac, `[["Ctrl", "K"]]` elsewhere, `[["G"], ["D"]]` for a sequence. */
export function hotkeyParts(spec: string, opts: { mac?: boolean } = {}): string[][] {
  const mac = opts.mac ?? isMacPlatform();
  const m = mac ? MAC_MODS : PC_MODS;
  return parseHotkey(spec).map((s) => {
    const out: string[] = [];
    // Mac order: ⌃ ⌥ ⇧ ⌘. PC order: Ctrl Alt Shift.
    if (mac) {
      if (s.ctrl) out.push(m.ctrl);
      if (s.alt) out.push(m.alt);
      if (s.shift) out.push(m.shift);
      if (s.mod) out.push(m.mod);
    } else {
      if (s.mod || s.ctrl) out.push(m.mod);
      if (s.alt) out.push(m.alt);
      if (s.shift) out.push(m.shift);
    }
    if (s.key) {
      const named = NAMES[s.key];
      out.push(
        named ? named[mac ? 0 : 1] : s.key.length === 1 ? s.key.toUpperCase() : s.key[0].toUpperCase() + s.key.slice(1),
      );
    }
    return out;
  });
}

/** One string for a spec: `⌘K` / `Ctrl+K`, steps separated by a space (`G D`). */
export function formatHotkey(spec: string, opts: { mac?: boolean } = {}): string {
  const mac = opts.mac ?? isMacPlatform();
  return hotkeyParts(spec, { mac })
    .map((p) => p.join(mac ? '' : '+'))
    .join(' ');
}

/** True when keystrokes on `el` are text entry (inputs, textareas, selects, contenteditable). */
export function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag !== 'INPUT') return false;
  const type = (el as HTMLInputElement).type;
  return !['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'color', 'file', 'image'].includes(type);
}
