'use client'

import { useState } from 'react'
import { type Reservation } from '@/lib/reservations'

// Marca la llegada desde las listas, igual que en el mapa de mesas. En una reserva
// marcada «No se presentó» también la corrige. No avisa al cliente.
export default function ArrivedButton({
  reservation: r, onSaved, className = '',
}: {
  reservation: Reservation
  onSaved: () => void
  className?: string
}) {
  const [saving, setSaving] = useState(false)
  const arrived = r.status === 'confirmed' && Boolean(r.arrived_at)

  async function toggle() {
    setSaving(true)
    try {
      const res = await fetch('/api/admin/reservations', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ id: r.id, action: 'arrived', arrived: !arrived }),
      })
      if (!res.ok) { alert('No se pudo guardar. Intente de nuevo.'); return }
      onSaved()
    } finally { setSaving(false) }
  }

  return (
    <button type="button" onClick={toggle} disabled={saving}
      title={arrived ? 'Tocar para deshacer' : undefined}
      className={`text-xs px-2 py-1 rounded-md border font-medium disabled:opacity-50 transition ${
        arrived
          ? 'bg-violet-600 border-violet-600 text-white'
          : 'bg-violet-500/10 border-violet-400/40 text-violet-700 dark:text-violet-300 hover:bg-violet-500/20'
      } ${className}`}>
      {saving ? '…' : arrived ? '✓ Ya llegaron' : '✓ Sí llegaron'}
    </button>
  )
}
