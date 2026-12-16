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
export const CLOSURE_RANGES: { from: string; to: string; es: string; en: string }[] = [
  {
    from: '2026-10-12',
    to: '2026-10-25',
    es: 'Cerrado del 12 al 25 de octubre — reabrimos el lunes 26.',
    en: 'Closed October 12–25 — we reopen on Monday, October 26.',
  },
  {
    // Not a closure: the restaurant is open, but online reservations are shut for the day.
    from: '2026-12-25',
    to: '2026-12-25',
    es: 'Ya no recibimos reservas para el 25 de diciembre.',
    en: 'We are no longer taking reservations for December 25.',
  },
  {
    // Not a closure: dinner is fully booked, so online reservations are shut for the night.
    from: '2026-12-31',
    to: '2026-12-31',
    es: 'Estamos llenos el 31 de diciembre — ya no recibimos reservas para esa fecha.',
    en: "We're fully booked on December 31 — we are no longer taking reservations for that date.",
  },
]

/** True when the given calendar date (YYYY-MM-DD) is a closed day. */
export function isClosedDate(dateStr: string): boolean {
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return false
  // Build the date in UTC so the weekday doesn't depend on the server timezone.
  if (CLOSED_WEEKDAYS.includes(new Date(Date.UTC(y, m - 1, d)).getUTCDay())) return true
  // YYYY-MM-DD strings compare correctly as plain strings.
  return CLOSURE_RANGES.some(r => dateStr >= r.from && dateStr <= r.to)
}

/** Notices for every upcoming/active closure (ends on or after `todayStr`), or null. */
export function closureNotice(lang: 'en' | 'es', todayStr: string): string | null {
  const notices = CLOSURE_RANGES.filter(range => range.to >= todayStr).map(range => range[lang])
  return notices.length ? notices.join(' ') : null
}
