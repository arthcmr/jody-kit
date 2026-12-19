export interface FixtureHit {
  rule: string;
  match: string;
  line: number;
}
export const RULES: { rule: string; re: RegExp; ok?: (m: RegExpExecArray) => boolean }[];
export function scanText(text: string): FixtureHit[];
export function scanDirs(
  dirs: string[],
  allow?: { file: string; rule?: string; match?: string }[],
): (FixtureHit & { file: string })[];
