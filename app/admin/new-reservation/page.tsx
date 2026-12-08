import { createClient } from '@/lib/supabase/server'
import { requirePage } from '@/lib/auth'
import NewReservationClient from './NewReservationClient'

export const metadata = { title: 'Nueva Reserva | Nanku Admin' }

export default async function NewReservationPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>
}) {
  const { user } = await requirePage('admin')
  const supabase = createClient()

  const { id } = await searchParams

  // In edit mode, pre-load the reservation server-side
  let existing = null
  if (id) {
    const { data } = await supabase.from('reservations').select('*').eq('id', id).single()
    existing = data ?? null
  }

  return (
    <NewReservationClient
      userEmail={user.email ?? ''}
      editId={id ?? null}
      existing={existing}
    />
  )
}
