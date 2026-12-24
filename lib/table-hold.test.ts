import { test } from 'node:test'
import assert from 'node:assert/strict'
import { heldAtSlot } from './table-hold'

const b = (time: string, status = 'confirmed') => ({ time, status })

test('holds a table for two hours from the start, across both time formats', () => {
  const all = [b('6:00 PM'), b('17:30'), b('16:00'), b('6:30 PM'), b('18:00', 'cancelled')]
  assert.deepEqual(heldAtSlot(all, '18:00').map(x => x.time), ['17:30', '6:00 PM'])
})
