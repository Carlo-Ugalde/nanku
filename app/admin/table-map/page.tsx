import { requirePage } from '@/lib/auth'
import TableMapClient from './TableMapClient'

export const metadata = { title: 'Mapa de Mesas | Nanku Admin' }

export default async function TableMapPage() {
  const { user, role } = await requirePage('admin', 'viewer')

  return <TableMapClient userEmail={user.email ?? ''} readOnly={role === 'viewer'} />
}
