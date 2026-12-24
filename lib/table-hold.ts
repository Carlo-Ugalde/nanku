// Which bookings are sitting at their tables when a given slot starts.
import { SEATING_MINUTES } from './auto-assign'
import { parseTimeToMinutes } from './time'

/**
 * Confirmed and pending bookings that started at the slot or less than one seating before it,
 * oldest first, so that the latest one wins when two share a table.
 */
export function heldAtSlot<T extends { time: string; status: string }>(bookings: T[], slot: string): T[] {
  const at = parseTimeToMinutes(slot)
  if (at === null) return []
  return bookings
    .filter(b => b.status === 'confirmed' || b.status === 'pending')
    .map(b => ({ b, start: parseTimeToMinutes(b.time) }))
    .filter((x): x is { b: T; start: number } => x.start !== null && x.start <= at && at - x.start < SEATING_MINUTES)
    .sort((a, z) => a.start - z.start)
    .map(x => x.b)
}
