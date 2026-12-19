import { parseTimeToMinutes } from './time'

/**
 * Single source of truth for when the restaurant is closed.
 * Keep in sync with the Google Business Profile hours.
 */

/**
 * Weekdays closed every week (0 = Sunday … 6 = Saturday).
 * Currently none. To close a weekday every week, add its number here (e.g. [3] = Wednesdays).
 */
export const CLOSED_WEEKDAYS: number[] = []

/**
 * Temporary closures (inclusive, YYYY-MM-DD, Costa Rica dates).
 * Past ranges are harmless and can be left in place or removed.
 */
export const CLOSURE_RANGES: {
  from: string
  to: string
  es: string
  en: string
  /** Set = the day stays bookable for lunch only; this is the last time accepted ("HH:MM", 24h). */
  lunchOnlyUntil?: string
}[] = [
  {
    from: '2026-10-12',
    to: '2026-10-25',
    es: 'Cerrado del 12 al 25 de octubre — reabrimos el lunes 26.',
    en: 'Closed October 12–25 — we reopen on Monday, October 26.',
  },
  {
    from: '2026-12-24',
    to: '2026-12-24',
    lunchOnlyUntil: '15:00',
    es: 'El 24 de diciembre la cena está llena — solo recibimos reservas para almuerzo, de 12:00 a 3:00 PM.',
    en: 'December 24: dinner is fully booked — we are taking lunch reservations only, 12:00 to 3:00 PM.',
  },
  {
    // Dinner is fully booked: only lunch is bookable. A 3:00 PM party leaves by 5:00 PM (2 h seating).
    from: '2026-12-25',
    to: '2026-12-25',
    lunchOnlyUntil: '15:00',
    es: 'El 25 de diciembre la cena está llena — solo recibimos reservas para almuerzo, de 12:00 a 3:00 PM.',
    en: 'December 25: dinner is fully booked — we are taking lunch reservations only, 12:00 to 3:00 PM.',
  },
  {
    from: '2026-12-31',
    to: '2026-12-31',
    lunchOnlyUntil: '15:00',
    es: 'El 31 de diciembre la cena está llena — solo recibimos reservas para almuerzo, de 12:00 a 3:00 PM.',
    en: 'December 31: dinner is fully booked — we are taking lunch reservations only, 12:00 to 3:00 PM.',
  },
]

/** True when the given calendar date (YYYY-MM-DD) is a closed day. */
export function isClosedDate(dateStr: string): boolean {
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return false
  // Build the date in UTC so the weekday doesn't depend on the server timezone.
  if (CLOSED_WEEKDAYS.includes(new Date(Date.UTC(y, m - 1, d)).getUTCDay())) return true
  // YYYY-MM-DD strings compare correctly as plain strings.
  return CLOSURE_RANGES.some(r => !r.lunchOnlyUntil && dateStr >= r.from && dateStr <= r.to)
}

/** True when no booking may be taken for that date and time: closed day, or past lunch on a lunch-only day. */
export function isSlotClosed(dateStr: string, time: string): boolean {
  if (isClosedDate(dateStr)) return true
  const limit = CLOSURE_RANGES.find(r => r.lunchOnlyUntil && dateStr >= r.from && dateStr <= r.to)?.lunchOnlyUntil
  if (!limit) return false
  const mins = parseTimeToMinutes(time)
  return mins === null || mins > parseTimeToMinutes(limit)!
}

/** Notices for every upcoming/active closure (ends on or after `todayStr`), or null. */
export function closureNotice(lang: 'en' | 'es', todayStr: string): string | null {
  const notices = CLOSURE_RANGES.filter(range => range.to >= todayStr).map(range => range[lang])
  return notices.length ? notices.join(' ') : null
}
