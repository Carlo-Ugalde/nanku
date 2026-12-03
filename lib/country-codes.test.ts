import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  COUNTRIES, FREQUENT_ISO, DEFAULT_COUNTRY_ISO,
  countryByIso, dialForIso, normalizePhoneCode, countryGroups, countryLabel,
} from './country-codes'

test('Belgium (+32) is in the list, with EN + ES names', () => {
  const be = countryByIso('BE')
  assert.ok(be)
  assert.equal(be.dial, '+32')
  assert.equal(be.en, 'Belgium')
  assert.equal(be.es, 'Bélgica')
})

test('every entry: unique ISO, +1..4 digit dial code, flag, both names', () => {
  const seen = new Set<string>()
  for (const c of COUNTRIES) {
    assert.ok(!seen.has(c.iso), `duplicate ISO ${c.iso}`)
    seen.add(c.iso)
    assert.match(c.iso, /^[A-Z]{2}$/)
    assert.match(c.dial, /^\+[1-9]\d{0,3}$/, `${c.iso} dial ${c.dial}`)
    assert.ok(c.flag.length >= 2 && c.en && c.es)
  }
  assert.ok(COUNTRIES.length >= 240)
})

test('countries that share a code stay separate options (+1, +7, +44)', () => {
  assert.equal(dialForIso('US'), '+1')
  assert.equal(dialForIso('CA'), '+1') // Canada is plain +1 now, never '+1-CA'
  assert.equal(dialForIso('RU'), '+7')
  assert.equal(dialForIso('KZ'), '+7')
  assert.equal(dialForIso('GB'), '+44')
  assert.equal(dialForIso('JE'), '+44')
  const { frequent, rest } = countryGroups('en')
  const all = [...frequent, ...rest]
  assert.equal(all.length, COUNTRIES.length)
  assert.equal(new Set(all.map((c) => c.iso)).size, COUNTRIES.length) // no option twice
})

test('1-, 2-, 3- and 4-digit codes', () => {
  assert.equal(dialForIso('US'), '+1')
  assert.equal(dialForIso('BE'), '+32')
  assert.equal(dialForIso('CR'), '+506')
  assert.equal(dialForIso('BS'), '+1242')
})

test('the original 31 options are still there, first and in the same order', () => {
  assert.equal(FREQUENT_ISO.length, 31)
  const { frequent } = countryGroups('es')
  assert.deepEqual(frequent.map((c) => c.iso), [...FREQUENT_ISO])
  assert.equal(frequent[0].iso, DEFAULT_COUNTRY_ISO)
  assert.equal(dialForIso('CR'), '+506')
})

test('rest is alphabetical in the page language', () => {
  const es = countryGroups('es').rest.map((c) => c.es)
  assert.deepEqual(es, [...es].sort((a, b) => a.localeCompare(b, 'es')))
  assert.equal(countryLabel(countryByIso('BE')!, 'es').endsWith('+32 Bélgica'), true)
  assert.equal(countryLabel(countryByIso('BE')!, 'en').endsWith('+32 Belgium'), true)
})

test('normalizePhoneCode', () => {
  assert.equal(normalizePhoneCode('+32'), '+32')
  assert.equal(normalizePhoneCode('32'), '+32')
  assert.equal(normalizePhoneCode(' +1 242 '), '+1242')
  assert.equal(normalizePhoneCode('+1-CA'), '+1') // legacy value from the old selector
  assert.equal(normalizePhoneCode('+506'), '+506')
  assert.equal(normalizePhoneCode('+12345'), null) // too long
  assert.equal(normalizePhoneCode('+0'), null)
  assert.equal(normalizePhoneCode('+32; DROP'), null)
  assert.equal(normalizePhoneCode(''), null)
  assert.equal(normalizePhoneCode(undefined), null)
  assert.equal(normalizePhoneCode(32), null)
})
