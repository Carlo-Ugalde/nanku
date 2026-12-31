'use client'

import { useState } from 'react'
import type { Reservation } from '@/lib/reservations'
import { adSummary, type BillCurrency } from '@/lib/ads-attribution'

const crc = (n: number) => `₡${n.toLocaleString('es-CR')}`
const usd = (n: number) => `$${n.toLocaleString('en-US')}`

export function AdBadge({ reservation }: { reservation: Reservation }) {
  if (reservation.ad_source !== 'google_ads') return null
  const estimated = reservation.ad_click_type === 'ga4_estimate'
  return (
    <span
      title={estimated ? 'Estimado con Google Analytics' : 'Llegó desde un anuncio de Google'}
      className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold border align-middle whitespace-nowrap bg-sky-100 text-sky-700 border-sky-300 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800"
    >
      Google Ads{estimated ? ' (est.)' : ''}
    </span>
  )
}

export function AdSummaryCard({ rows }: { rows: Reservation[] }) {
  const s = adSummary(rows)
  if (!s.total) return null
  const income = [s.crc ? crc(s.crc) : '', s.usd ? usd(s.usd) : ''].filter(Boolean).join(' + ') || '—'
  return (
    <div className="rounded-xl border border-sky-200 dark:border-sky-900/40 bg-sky-50 dark:bg-sky-950/20 px-4 py-3 mb-5 text-sm text-sky-900 dark:text-sky-200">
      <span className="font-semibold">Google Ads</span> (según los filtros) · Reservas: {s.total} ·{' '}
      Llegaron: {s.arrived} · Canceladas o sin presentarse: {s.lost} · Consumo anotado:{' '}
      <span className="font-semibold">{income}</span> (cuentas: {s.bills})
    </div>
  )
}

/** Total spent by an ad-sourced table, typed in by an admin. */
export function BillField({ reservation, onSaved }: { reservation: Reservation; onSaved: () => void }) {
  const [editing, setEditing]   = useState(false)
  const [amount, setAmount]     = useState('')
  const [currency, setCurrency] = useState<BillCurrency>('CRC')
  const [saving, setSaving]     = useState(false)
  const { bill_amount, bill_currency } = reservation

  function open() {
    setAmount(bill_amount ? String(Number(bill_amount)) : '')
    setCurrency(bill_currency === 'USD' ? 'USD' : 'CRC')
    setEditing(true)
  }

  async function save() {
    setSaving(true)
    try {
      const res = await fetch('/api/admin/reservations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        // An empty box clears the bill.
        body: JSON.stringify({ id: reservation.id, action: 'bill', amount: amount.trim() ? Number(amount) : null, currency }),
      })
      if (!res.ok) {
        alert((await res.json()).error ?? 'No se pudo guardar la cuenta')
        return
      }
      setEditing(false)
      onSaved()
    } finally { setSaving(false) }
  }

  if (!editing) {
    return (
      <button onClick={open}
        className="text-xs px-2 py-1 rounded-md border border-sky-500/40 text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 transition whitespace-nowrap">
        {bill_amount ? (bill_currency === 'USD' ? usd(Number(bill_amount)) : crc(Number(bill_amount))) : '+ Cuenta'}
      </button>
    )
  }

  return (
    <span className="inline-flex items-center gap-1">
      <input type="number" min="0" inputMode="decimal" autoFocus value={amount} onChange={e => setAmount(e.target.value)}
        aria-label="Total de la cuenta"
        className="w-24 bg-gray-100 dark:bg-zinc-800 border border-gray-300 dark:border-zinc-700 rounded-md px-2 py-1 text-xs" />
      <select value={currency} onChange={e => setCurrency(e.target.value as BillCurrency)} aria-label="Moneda"
        className="bg-gray-100 dark:bg-zinc-800 border border-gray-300 dark:border-zinc-700 rounded-md px-1 py-1 text-xs">
        <option value="CRC">₡</option>
        <option value="USD">$</option>
      </select>
      <button onClick={save} disabled={saving} className="text-xs px-2 py-1 rounded-md bg-sky-500 text-white disabled:opacity-50">✓</button>
      {/* A word, not ✕: the red ✕ next to it cancels the reservation. */}
      <button onClick={() => setEditing(false)} className="text-xs px-1 py-1 text-gray-400 hover:underline">Cerrar</button>
    </span>
  )
}
