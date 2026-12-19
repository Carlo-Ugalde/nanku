import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isClosedDate, isSlotClosed } from './closed-days'
import { seatingsOverlap } from './auto-assign'

test('Dec 24, 25 and 31 stay bookable for lunch only', () => {
  for (const date of ['2026-12-24', '2026-12-25', '2026-12-31']) {
    assert.equal(isClosedDate(date), false)
    for (const time of ['12:00 PM', '1:30 PM', '3:00 PM', '15:00']) assert.equal(isSlotClosed(date, time), false, time)
    for (const time of ['3:30 PM', '15:30', '7:00 PM', '21:00', 'tarde']) assert.equal(isSlotClosed(date, time), true, time)
  }
})

test('normal days and full closures are unchanged', () => {
  assert.equal(isSlotClosed('2026-12-30', '7:00 PM'), false)
  assert.equal(isSlotClosed('2026-12-23', '7:00 PM'), false)
  assert.equal(isSlotClosed('2026-12-26', '7:00 PM'), false)
  assert.equal(isSlotClosed('2026-10-12', '12:00 PM'), true)
})

test('a table is held for two hours in either direction', () => {
  assert.equal(seatingsOverlap('7:00 PM', '20:30'), true)
  assert.equal(seatingsOverlap('3:00 PM', '5:00 PM'), false)
})
