import { test } from 'node:test'
import assert from 'node:assert/strict'
import { adCookieFromUrl, adColumns, adSummary, parseBill } from './ads-attribution'

const now = new Date('2026-12-30T18:00:00Z')
const url = (query: string) => new URLSearchParams(query)

test('an ad click becomes a cookie and then reservation columns', () => {
  const cookie = adCookieFromUrl(url('gad_source=1&gclid=Cj0KCQiA_abc-123'), now)!
  assert.deepEqual(adColumns(cookie, now), {
    ad_source: 'google_ads',
    ad_click_type: 'gclid',
    ad_click_id: 'Cj0KCQiA_abc-123',
    ad_clicked_at: '2026-12-30T18:00:00.000Z',
  })
})

test('recognises iOS click ids, gad_source alone and manual utm tags', () => {
  for (const [query, type] of [
    ['gbraid=0AAAAA', 'gbraid'],
    ['wbraid=Cj8K', 'wbraid'],
    ['gad_source=1', 'gad_source'],
    ['utm_source=google&utm_medium=cpc', 'utm'],
  ]) {
    assert.equal(adColumns(adCookieFromUrl(url(query), now)!, now)?.ad_click_type, type)
  }
})

test('other visits and junk are not marked', () => {
  for (const query of ['', 'utm_source=google&utm_medium=organic', 'fbclid=abc', 'gclid=', 'gclid=a.b%3Bc']) {
    assert.equal(adCookieFromUrl(url(query), now), null)
  }
  for (const cookie of [undefined, '', 'gclid.abc.def', 'other.1.abc', 'gclid.1.<script>']) {
    assert.equal(adColumns(cookie, now), null)
  }
})

test('a click older than 90 days no longer counts', () => {
  const cookie = adCookieFromUrl(url('gclid=abc'), now)!
  assert.ok(adColumns(cookie, new Date('2027-03-29T18:00:00Z')))
  assert.equal(adColumns(cookie, new Date('2027-03-31T18:00:00Z')), null)
})

test('parses a table bill and rejects bad input', () => {
  assert.deepEqual(parseBill(45000, 'CRC'), { bill_amount: 45000, bill_currency: 'CRC' })
  assert.deepEqual(parseBill(null, undefined), { bill_amount: null, bill_currency: null })
  for (const [amount, currency] of [[0, 'CRC'], [-5, 'USD'], [NaN, 'CRC'], ['45', 'CRC'], [45, 'EUR']]) {
    assert.equal(parseBill(amount, currency), null)
  }
})

test('summarises only ad reservations and never counts lost ones as income', () => {
  assert.deepEqual(
    adSummary([
      { status: 'confirmed', ad_source: 'google_ads', bill_amount: 40000, bill_currency: 'CRC' },
      { status: 'confirmed', ad_source: 'google_ads', bill_amount: 80, bill_currency: 'USD' },
      { status: 'confirmed', ad_source: 'google_ads', arrived_at: '2026-12-30T01:00:00Z' },
      { status: 'no_show', ad_source: 'google_ads', bill_amount: 999, bill_currency: 'CRC' },
      { status: 'cancelled', ad_source: 'google_ads' },
      { status: 'confirmed', ad_source: null, bill_amount: 1000, bill_currency: 'CRC' },
    ]),
    { total: 5, arrived: 3, lost: 2, bills: 2, crc: 40000, usd: 80 },
  )
})
