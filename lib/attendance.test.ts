import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ARRIVAL_GRACE_MINUTES, CHANGE_REASONS, COPY, NOTE_MAX_LENGTH,
  attendanceFlag, buildChangeNote, canRespond, formatDateLong, isUuid, parseLang, parseNote, parseReason, parseResponse,
} from './attendance'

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

test('only the known change reasons are accepted', () => {
  assert.equal(parseReason('time'), 'time')
  assert.equal(parseReason('cancel'), 'cancel')
  for (const bad of ['', 'TIME', 'other', 'toString', '__proto__', 'constructor', null, undefined, 1]) {
    assert.equal(parseReason(bad), null, String(bad))
  }
})

test('the note is plain, trimmed and capped', () => {
  assert.equal(parseNote('  we would like 8:00 PM  '), 'we would like 8:00 PM')
  assert.equal(parseNote('a\u0000b\u0007c'), 'abc') // control characters dropped
  assert.equal(parseNote('line one\nline two'), 'line one\nline two') // newline kept
  assert.equal(parseNote('   '), null)
  assert.equal(parseNote(''), null)
  for (const bad of [null, undefined, 5, {}, ['x']]) assert.equal(parseNote(bad), null)
  assert.equal(parseNote('x'.repeat(NOTE_MAX_LENGTH + 300))?.length, NOTE_MAX_LENGTH)
})

test('reason and message are stored together, in English labels', () => {
  assert.equal(buildChangeNote('time', "we'd like 8:00 PM"), "Different time: we'd like 8:00 PM")
  assert.equal(buildChangeNote('cancel', ''), 'Cancel')
  assert.equal(buildChangeNote(undefined, 'we are 2 more people'), 'we are 2 more people')
  assert.equal(buildChangeNote('bogus', 'hello'), 'hello') // unknown reason ignored
  assert.equal(buildChangeNote(undefined, undefined), null)
  assert.equal(buildChangeNote('guests', 'y'.repeat(900))?.length, NOTE_MAX_LENGTH)
  assert.equal(CHANGE_REASONS.guests, 'Different number of guests')
})

test('both languages have the same copy keys and every reason has a label', () => {
  assert.deepEqual(Object.keys(COPY.en).sort(), Object.keys(COPY.es).sort())
  for (const key of Object.keys(CHANGE_REASONS)) {
    assert.ok((COPY.en.reasons as Record<string, string>)[key], `en ${key}`)
    assert.ok((COPY.es.reasons as Record<string, string>)[key], `es ${key}`)
  }
})

test('the panel flag only shows on confirmed campaign reservations still ahead', () => {
  const r = { status: 'confirmed', date: '2026-12-31', attendance_status: null as string | null }
  assert.equal(attendanceFlag(r, '2026-12-30'), 'awaiting')
  assert.equal(attendanceFlag({ ...r, attendance_status: 'needs_change' }, '2026-12-30'), 'change')
  assert.equal(attendanceFlag({ ...r, attendance_status: 'confirmed' }, '2026-12-30'), null)
  assert.equal(attendanceFlag({ ...r, status: 'cancelled' }, '2026-12-30'), null)
  assert.equal(attendanceFlag({ ...r, date: '2026-12-25' }, '2026-12-30'), null)
  assert.equal(attendanceFlag({ ...r, date: '2026-12-30' }, '2026-12-30'), null)
})
