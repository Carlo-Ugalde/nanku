import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ARRIVAL_GRACE_MINUTES, COPY, canRespond, formatDateLong, isUuid, parseLang, parseResponse } from './attendance'

test('only a real uuid is accepted as a link id', () => {
  assert.equal(isUuid('7d151ced-e10d-432f-8907-c83d4bcbadac'), true)
  assert.equal(isUuid('7D151CED-E10D-432F-8907-C83D4BCBADAC'), true)
  for (const bad of ['', 'abc', "7d151ced-e10d-432f-8907-c83d4bcbadac' or 1=1", '7d151ced-e10d-432f-8907-c83d4bcbadac/x', null, undefined, 42]) {
    assert.equal(isUuid(bad), false, String(bad))
  }
})

test('only the two known answers are accepted', () => {
  assert.equal(parseResponse('confirmed'), 'confirmed')
  assert.equal(parseResponse('needs_change'), 'needs_change')
  for (const bad of ['', 'yes', 'cancelled', 'CONFIRMED', null, undefined, 1]) assert.equal(parseResponse(bad), null, String(bad))
})

test('language defaults to English unless Spanish is asked for', () => {
  assert.equal(parseLang('es'), 'es')
  assert.equal(parseLang('en'), 'en')
  assert.equal(parseLang(undefined), 'en')
  assert.equal(parseLang('fr'), 'en')
})

test('only an active confirmed reservation, today or later, can answer', () => {
  const today = '2026-12-21'
  assert.equal(canRespond({ status: 'confirmed', date: '2026-12-24' }, today), true)
  assert.equal(canRespond({ status: 'confirmed', date: '2026-12-24' }, '2026-12-24'), true) // same day still works
  assert.equal(canRespond({ status: 'confirmed', date: '2026-12-20' }, today), false) // already past
  assert.equal(canRespond({ status: 'confirmed', date: '2026-12-23' }, today), false) // not a campaign date
  assert.equal(canRespond({ status: 'confirmed', date: '2026-12-26' }, today), false)
  assert.equal(canRespond({ status: 'confirmed', date: '2026-12-31' }, today), true)
  for (const status of ['pending', 'cancelled', 'no_show', 'reschedule_proposed']) {
    assert.equal(canRespond({ status, date: '2026-12-24' }, today), false, status)
  }
})

test('long dates read right in both languages (no timezone shift)', () => {
  assert.equal(formatDateLong('2026-12-24', 'en'), 'Thursday, December 24')
  assert.match(formatDateLong('2026-12-24', 'es'), /jueves.*24.*diciembre/i)
  assert.equal(formatDateLong('2026-12-31', 'en'), 'Thursday, December 31')
})

test('the 15-minute arrival policy is stated in both languages', () => {
  assert.equal(ARRIVAL_GRACE_MINUTES, 15)
  assert.match(COPY.en.policy, /15 minutes/)
  assert.match(COPY.es.policy, /15 minutos/)
  assert.match(COPY.en.doneYes('x'), /15 minutes/)
  assert.match(COPY.es.doneYes('x'), /15 minutos/)
})
