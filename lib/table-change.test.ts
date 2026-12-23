import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseTableChange, conflictingTables } from './table-change'

test('accepts one zone and links 06SA with 07SA', () => {
  assert.deepEqual(parseTableChange(['06SA']), { zone: 'salon', tableIds: ['06SA', '07SA'] })
  assert.deepEqual(parseTableChange(['01TE', '02TE']), { zone: 'terraza', tableIds: ['01TE', '02TE'] })
})

test('allows leaving a reservation without a table', () => {
  assert.deepEqual(parseTableChange([]), { zone: null, tableIds: [] })
})

test('rejects unknown ids, mixed zones and bad input', () => {
  for (const bad of [['13TE'], ['01SA', '01TE'], [1], '01SA', undefined]) {
    assert.equal(parseTableChange(bad), null)
  }
})

test('reports only tables held in an overlapping seating', () => {
  const others = [
    { time: '7:00 PM', table_ids: ['01SA'] },
    { time: '12:00', table_ids: ['02SA'] },
  ]
  assert.deepEqual(conflictingTables(['01SA', '02SA'], '19:30', others), ['01SA'])
})
