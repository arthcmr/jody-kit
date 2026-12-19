// Patterns that must never appear in the built kit (docs/02 sections 5 and 6). Shared by check-dist.mjs and
// test-consumers.mjs (which scans the installed copy). EXTEND here.
/** @type {[RegExp, string][]} */
export const BANNED = [
  [/(?<![\w.$])eval\s*\(/, 'eval('],
  [/\bnew\s+Function\s*\(/, 'new Function'],
  [/(?<![\w.$])fetch\s*\(/, 'fetch('],
  [/\bXMLHttpRequest\b/, 'XMLHttpRequest'],
  [/\bWebSocket\b/, 'WebSocket'],
  [/\bEventSource\b/, 'EventSource'],
  [/\bsendBeacon\b/, 'sendBeacon'],
  [/(?<![\w.$])chrome\s*\./, 'chrome.*'],
  [/\bindexedDB\b/, 'indexedDB'],
  [/\bBroadcastChannel\b/, 'BroadcastChannel'],
  [/\b(?:localStorage|sessionStorage)\b/, 'localStorage/sessionStorage'],
  [/\bhistory\s*\.\s*(?:pushState|replaceState)\b/, 'history navigation'],
  [/['"](?:react-router(?:-dom)?|wouter|@tanstack\/(?:react-)?router)['"]/, 'router package'],
  [/\.innerHTML\s*=(?!=)/, 'innerHTML assignment'],
  [/createElement\(\s*['"]script['"]\s*\)/, 'dynamic <script>'],
  [/\bdangerouslySetInnerHTML\b/, 'dangerouslySetInnerHTML'],
  [/alvo-kit/, 'the string alvo-kit'],
];

/**
 * The one sanctioned exception: the guarded `browserStorage()` adapter (src/internal/storage.ts) reads `localStorage`
 * twice (typeof check and value). Allowed by built file path (relative to dist, posix) and only up to that count;
 * `sessionStorage` and any other file stay banned.
 * @type {Record<string, { pattern: RegExp, what: string, max: number }>}
 */
export const ALLOWED_USES = {
  'internal/storage.js': { pattern: /\blocalStorage\b/g, what: 'localStorage/sessionStorage', max: 2 },
};

/**
 * Banned patterns found in a built file.
 * @param {string} text file contents
 * @param {string} relFromDist path relative to dist, with either separator
 * @returns {string[]} one description per banned pattern hit
 */
export function bannedHits(text, relFromDist) {
  const rel = relFromDist.split('\\').join('/');
  const allow = ALLOWED_USES[rel];
  const hits = [];
  for (const [re, what] of BANNED) {
    if (!re.test(text)) continue;
    if (allow && allow.what === what) {
      const withoutAllowed = text.replace(allow.pattern, '');
      const used = (text.match(allow.pattern) ?? []).length;
      if (used <= allow.max && !re.test(withoutAllowed)) continue;
    }
    hits.push(what);
  }
  return hits;
}
