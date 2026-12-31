// Remembers that a visitor arrived through a Google ad so a later reservation can
// be marked. middleware.ts sets the cookie on landing, /api/reservations reads it.

export const AD_COOKIE = 'nk_ad'
export const AD_COOKIE_MAX_AGE = 90 * 24 * 60 * 60 // seconds

const CLICK_PARAMS = ['gclid', 'gbraid', 'wbraid', 'gad_source'] as const
const ID_RE = /^[A-Za-z0-9_-]{1,512}$/
const COOKIE_RE = /^(gclid|gbraid|wbraid|gad_source|utm)\.(\d{1,12})\.([A-Za-z0-9_-]{1,512})$/

/** Cookie value for a landing URL that came from a Google ad, or null for any other visit. */
export function adCookieFromUrl(params: URLSearchParams, now = new Date()): string | null {
  const stamp = Math.floor(now.getTime() / 1000)
  for (const type of CLICK_PARAMS) {
    const id = params.get(type)
    if (id && ID_RE.test(id)) return `${type}.${stamp}.${id}`
  }
  // Manually tagged ad links carry no click id.
  if (params.get('utm_source') === 'google' && params.get('utm_medium') === 'cpc') {
    return `utm.${stamp}.cpc`
  }
  return null
}

/** Columns to store on the reservation; null if the cookie is missing, malformed or expired. */
export function adColumns(cookie: string | undefined, now = new Date()) {
  const match = COOKIE_RE.exec(cookie ?? '')
  if (!match) return null
  const clickedAt = Number(match[2]) * 1000
  const age = now.getTime() - clickedAt
  if (age > AD_COOKIE_MAX_AGE * 1000 || age < -60_000) return null
  return {
    ad_source: 'google_ads',
    ad_click_type: match[1],
    ad_click_id: match[3],
    ad_clicked_at: new Date(clickedAt).toISOString(),
  }
}

export type BillCurrency = 'CRC' | 'USD'

/** A table's total as typed by staff. `null` amount clears it; `null` result means invalid. */
export function parseBill(amount: unknown, currency: unknown) {
  if (amount === null) return { bill_amount: null, bill_currency: null }
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount >= 100_000_000) return null
  if (currency !== 'CRC' && currency !== 'USD') return null
  return { bill_amount: Math.round(amount * 100) / 100, bill_currency: currency as BillCurrency }
}

type SummaryRow = {
  status: string
  ad_source?: string | null
  arrived_at?: string | null
  bill_amount?: number | null
  bill_currency?: string | null
}

export function adSummary(rows: SummaryRow[]) {
  const summary = { total: 0, arrived: 0, lost: 0, bills: 0, crc: 0, usd: 0 }
  for (const r of rows) {
    if (r.ad_source !== 'google_ads') continue
    summary.total++
    if (r.status === 'cancelled' || r.status === 'no_show') {
      summary.lost++
      continue
    }
    if (r.arrived_at || r.bill_amount) summary.arrived++
    if (r.bill_amount) {
      summary.bills++
      if (r.bill_currency === 'USD') summary.usd += Number(r.bill_amount)
      else summary.crc += Number(r.bill_amount)
    }
  }
  return summary
}
