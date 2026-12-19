/** Seconds as `mm:ss` (minutes grow past 99 without wrapping). Negative and fractional input is clamped and rounded. */
export function formatTimer(seconds: number): string {
  const total = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
