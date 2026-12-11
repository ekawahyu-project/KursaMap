export const MS_PER_HOUR = 3_600_000;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

/** Simulated "now": real clock shifted by the demo time offset. */
export function simNow(timeOffsetMs: number, realNow: number = Date.now()): number {
  return realNow + timeOffsetMs;
}

export function addDays(ms: number, days: number): number {
  return ms + days * MS_PER_DAY;
}

export function toIso(ms: number): string {
  return new Date(ms).toISOString();
}
