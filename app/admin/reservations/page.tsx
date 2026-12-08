import { requirePage } from '@/lib/auth'
import ReservationsClient from './ReservationsClient'

export const metadata = { title: 'Reservaciones | Nanku Admin' }

export default async function ReservationsPage() {
  const { user, role } = await requirePage('admin', 'viewer')

  return <ReservationsClient userEmail={user.email ?? ''} readOnly={role === 'viewer'} />
}
