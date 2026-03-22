/**
 * Timezone-aware date boundary helpers for dashboard queries.
 *
 * Uses Intl.DateTimeFormat for DST-safe date computation.
 * Server timezone is US Eastern (per assumption A7).
 */

const SERVER_TIMEZONE = 'America/New_York';

/**
 * Returns today's date in YYYY-MM-DD format, computed in the server timezone.
 * This handles DST transitions correctly — no manual offset math.
 */
export function getTodayLocal(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SERVER_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')!.value;
  const month = parts.find((p) => p.type === 'month')!.value;
  const day = parts.find((p) => p.type === 'day')!.value;
  return `${year}-${month}-${day}`;
}

/**
 * Returns the end-of-week (Sunday) date in YYYY-MM-DD format, computed in
 * the server timezone. Week boundaries are Monday–Sunday per spec.
 */
export function getEndOfWeekSunday(): string {
  const today = getTodayLocal();
  const [year, month, day] = today.split('-').map(Number);

  // Create a date in local terms (we only need day-of-week arithmetic)
  const d = new Date(year, month - 1, day);
  const dayOfWeek = d.getDay(); // 0=Sunday, 1=Monday, ...

  // Days until Sunday: if today is Sunday (0), add 0; Monday (1), add 6; etc.
  const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
  d.setDate(d.getDate() + daysUntilSunday);

  const sy = d.getFullYear().toString();
  const sm = (d.getMonth() + 1).toString().padStart(2, '0');
  const sd = d.getDate().toString().padStart(2, '0');
  return `${sy}-${sm}-${sd}`;
}
