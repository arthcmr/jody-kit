import { createRng, type Rng } from './rng';

/** FNV-1a hash of "seed::name" to a 32-bit integer. Used to give every generator its own sub-stream. */
export function hashSeed(seed: number | string, name: string): number {
  const text = `${seed}::${name}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A fresh generator for one named sub-stream of a seed. */
export function streamFor(seed: number | string, name: string): Rng {
  return createRng(hashSeed(seed, name));
}

/** `n` distinct items in a seeded random order. Cycles with the order repeated when `n` exceeds the list. */
export function pickMany<T>(rng: Rng, items: readonly T[], n: number): T[] {
  const out: T[] = [];
  while (out.length < n) {
    const pool = items.slice();
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = rng.int(0, i);
      [pool[i], pool[j]] = [pool[j] as T, pool[i] as T];
    }
    out.push(...pool.slice(0, n - out.length));
  }
  return out;
}

/** Lowercase ASCII slug: "Zoë O'Connell" becomes "zoe-oconnell". */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Initials from the first letters of the first two words. */
export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
}

/** Random walk of positive numbers, for sparklines and series. */
export function walk(rng: Rng, points: number, start: number, volatility = 0.12, drift = 0.02): number[] {
  const out: number[] = [];
  let v = start;
  for (let i = 0; i < points; i += 1) {
    out.push(Math.round(v * 100) / 100);
    v = Math.max(1, v * (1 + drift + (rng.next() - 0.5) * 2 * volatility));
  }
  return out;
}
