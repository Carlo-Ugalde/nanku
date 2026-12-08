export type Role = 'admin' | 'viewer'

// Stored in app_metadata, which users cannot edit themselves. No role = no access.
export function getRole(user: { app_metadata?: Record<string, unknown> } | null | undefined): Role | null {
  const role = user?.app_metadata?.role
  return role === 'admin' || role === 'viewer' ? role : null
}
