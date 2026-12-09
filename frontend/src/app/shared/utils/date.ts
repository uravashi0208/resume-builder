// src/app/shared/utils/date.ts
// Dates in this app are plain "yyyy-mm-dd" strings (no time zones involved).

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad = (n: number) => String(n).padStart(2, '0');

/** today (local) as yyyy-mm-dd */
export function todayIso(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "2026-11-24" -> "2026-11" */
export const monthKey = (iso?: string | null): string => (iso ?? '').slice(0, 7);

/** "2026-11-24" -> "24 Nov 2026"; anything else is returned unchanged */
export function shortDate(iso?: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : (iso ?? '');
}

/** "2026-11-24" -> "24 November 2026" (letters); anything else is returned unchanged */
export function longDate(iso?: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m ? `${+m[3]} ${MONTH_NAMES[+m[2] - 1]} ${m[1]}` : (iso ?? '');
}

/** "2026-11-24" -> { day: 24, month: 'Nov' } (for calendar-style tiles) */
export function dateParts(iso?: string | null): { day: string; month: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m ? { day: String(+m[3]), month: MONTHS[+m[2] - 1] } : { day: '', month: '' };
}

/** whole days from `from` to `to` (both yyyy-mm-dd); negative = `to` is in the past */
export function daysBetween(from: string, to: string): number {
  const t = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  return Math.round((t(to) - t(from)) / 86_400_000);
}

/** adds `n` days to a yyyy-mm-dd date */
export function addDays(iso: string, n: number): string {
  const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
