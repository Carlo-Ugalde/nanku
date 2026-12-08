import { NextResponse } from 'next/server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getRole, type Role } from '@/lib/roles'

// getUser() validates the token with Supabase Auth. getSession() only reads the
// cookie, so it must never be used to authorize a request on the server.
async function currentStaff() {
  const { data: { user }, error } = await createClient().auth.getUser()
  if (error || !user) return null
  return { user, role: getRole(user) }
}

/** API routes: returns the caller's role, or the error response to send back. */
export async function authorize(...allowed: Role[]) {
  const staff = await currentStaff()
  if (!staff) return { denied: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  if (!staff.role || !allowed.includes(staff.role)) {
    return { denied: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }
  return { role: staff.role }
}

/** Pages: unknown users go to login; viewers go back to the reservations list. */
export async function requirePage(...allowed: Role[]) {
  const staff = await currentStaff()
  if (!staff?.role) redirect('/admin/login')
  if (!allowed.includes(staff.role)) redirect('/admin/reservations')
  return { user: staff.user, role: staff.role }
}
