'use client'

import { useState } from 'react'
import { attendanceFlag } from '@/lib/attendance'
import { type Reservation, STATUS_LABELS, STATUS_STYLES, todayCR } from '@/lib/reservations'
import ArrivedButton from './ArrivedButton'

const FLAGS = {
  awaiting: { label: 'Pendiente por confirmar', style: 'bg-fuchsia-100 text-fuchsia-700 border-fuchsia-300' },
  change:   { label: 'Pide cambio',             style: 'bg-orange-100 text-orange-700 border-orange-300' },
}

export default function StatusBadge({
  reservation: r, canEdit, onSaved,
}: {
  reservation: Reservation
  canEdit: boolean
  onSaved: () => void
}) {
  const [saving, setSaving] = useState(false)
  const flag = attendanceFlag(r, todayCR())
  const { label, style } = flag ? FLAGS[flag] : { label: STATUS_LABELS[r.status], style: STATUS_STYLES[r.status] }

  // The guest confirmed by phone or WhatsApp instead of using the link.
  async function markConfirmed() {
    setSaving(true)
    try {
      const res = await fetch('/api/admin/reservations', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ id: r.id, action: 'attendance_confirmed' }),
      })
      if (!res.ok) { alert('No se pudo guardar. Intente de nuevo.'); return }
      onSaved()
    } finally { setSaving(false) }
  }

  // A «No se presentó» gets «Sí llegaron» to its right, to correct it.
  const canArrive = canEdit && r.status === 'no_show' && r.date <= todayCR()

  return (
    <span className={`inline-flex gap-1 ${canArrive ? 'flex-row flex-wrap items-center' : 'flex-col items-start'}`}>
      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${style}`}>
        {label}
      </span>
      {canArrive && <ArrivedButton reservation={r} onSaved={onSaved} />}
      {flag && canEdit && (
        <button onClick={markConfirmed} disabled={saving}
          className="text-[11px] px-2 py-0.5 rounded-md border border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10 disabled:opacity-50 transition">
          {saving ? '…' : '✓ Ya confirmó'}
        </button>
      )}
    </span>
  )
}
