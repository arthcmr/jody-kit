/** Result of scoring a passphrase. */
export interface PassphraseStrength {
  /** 0 (empty) to 4 (strong). The bar fills `score` quarters. */
  score: 0 | 1 | 2 | 3 | 4;
  /** True when it is good enough to accept. */
  ok: boolean;
  /** Short advice or praise to show under the bar. */
  hint: string;
}

const COMMON = ['password', 'passw0rd', 'qwerty', 'letmein', '123456', 'abc123', 'iloveyou', 'welcome', 'admin'];

/**
 * Simple default scoring: length first (8, 12 and 16 characters), then variety (three character classes, or four words).
 * Repeated characters and common passwords cap the score at 1. Pass your own function to `PassphraseField` for anything stricter.
 */
export function scorePassphrase(value: string): PassphraseStrength {
  const v = value ?? '';
  if (!v) return { score: 0, ok: false, hint: '' };
  const lower = v.toLowerCase();
  const weak = /^(.)\1*$/.test(v) || COMMON.some((w) => lower.includes(w));
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(v)).length;
  const words = v
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1).length;
  let score = 0;
  if (v.length >= 8) score++;
  if (v.length >= 12) score++;
  if (v.length >= 16) score++;
  if (classes >= 3 || words >= 4) score++;
  if (score === 0) score = 1;
  if (weak) score = 1;
  const s = Math.min(4, score) as PassphraseStrength['score'];
  const ok = s >= 3;
  return {
    score: s,
    ok,
    hint: weak
      ? 'That is easy to guess. Try a few unrelated words.'
      : ok
        ? 'Strong enough.'
        : 'Use at least 12 characters. A few unrelated words works well.',
  };
}
