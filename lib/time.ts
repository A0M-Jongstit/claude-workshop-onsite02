// Dates are decided by the server in Asia/Bangkok, never by the browser's
// clock. Users are all at one Thai site; Vercel's servers run UTC.
//
// A date is always a plain 'YYYY-MM-DD' string with no time and no timezone.

const BANGKOK = 'Asia/Bangkok';
const DEFAULT_MAX_ADVANCE_DAYS = 14;

const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: BANGKOK,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

/** Today's date in Bangkok, as 'YYYY-MM-DD'. */
export function bangkokToday(): string {
  return dateFormatter.format(new Date());
}

/** The current hour in Bangkok, 0-23. */
export function bangkokHour(): number {
  const hour = new Intl.DateTimeFormat('en-GB', {
    timeZone: BANGKOK,
    hour: '2-digit',
    hour12: false
  }).format(new Date());
  return Number.parseInt(hour, 10);
}

/** Shifts a 'YYYY-MM-DD' string by whole days. Pure; no timezone involved. */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return shifted.toISOString().slice(0, 10);
}

/** How far ahead a Booker may reserve. Configurable so tests can pin it. */
export function maxAdvanceDays(): number {
  const parsed = Number.parseInt(process.env.MAX_ADVANCE_DAYS ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_ADVANCE_DAYS;
}

/** The latest date a Booker may reserve, as 'YYYY-MM-DD'. */
export function maxBookableDate(): string {
  return addDays(bangkokToday(), maxAdvanceDays());
}

/** True when a 'YYYY-MM-DD' string is a real calendar date. */
export function isValidDateString(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [year, month, day] = date.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}
