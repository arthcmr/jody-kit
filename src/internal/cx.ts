/** A class name part: falsy values are skipped. */
export type ClassPart = string | false | null | undefined | 0;

/** Joins class names, skipping falsy parts. `className` props go last so callers win. */
export function cx(...parts: ClassPart[]): string {
  let out = '';
  for (const p of parts) {
    if (p) out = out ? `${out} ${p}` : p;
  }
  return out;
}
