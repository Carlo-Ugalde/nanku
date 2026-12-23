// Pure rules for moving a confirmed reservation to other tables.
import { SALON_TABLES, TERRAZA_TABLES, expandTableIds } from './tables'
import { seatingsOverlap } from './auto-assign'

const SALON_IDS = new Set(SALON_TABLES.map(t => t.id))
const TERRAZA_IDS = new Set(TERRAZA_TABLES.map(t => t.id))

export type TableChange = { zone: 'salon' | 'terraza' | null; tableIds: string[] }

/**
 * Validates the requested tables. An empty list is allowed and leaves the
 * reservation without a table, which is how two parties swap places.
 * Returns null for unknown ids or a mix of salón and terraza.
 */
export function parseTableChange(input: unknown): TableChange | null {
  if (!Array.isArray(input) || !input.every(id => typeof id === 'string')) return null
  const tableIds = expandTableIds(input as string[])
  if (!tableIds.length) return { zone: null, tableIds }
  if (tableIds.every(id => SALON_IDS.has(id))) return { zone: 'salon', tableIds }
  if (tableIds.every(id => TERRAZA_IDS.has(id))) return { zone: 'terraza', tableIds }
  return null
}

/** Requested tables already held by another reservation in an overlapping seating. */
export function conflictingTables(
  tableIds: string[],
  time: string,
  others: { time: string; table_ids: string[] | null }[],
): string[] {
  const busy = new Set(
    others.filter(o => seatingsOverlap(o.time, time)).flatMap(o => expandTableIds(o.table_ids ?? [])),
  )
  return tableIds.filter(id => busy.has(id))
}
