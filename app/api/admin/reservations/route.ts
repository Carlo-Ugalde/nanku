import { NextRequest, NextResponse } from 'next/server'
import { authorize } from '@/lib/auth'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { expandTableIds } from '@/lib/tables'
import { parseTableChange, conflictingTables } from '@/lib/table-change'
import { parseBill } from '@/lib/ads-attribution'

function svcClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )
}

// Viewers only get what the floor staff needs (no email or CRM ids).
const VIEWER_COLUMNS = 'id,name,phone,phone_code,date,time,party_size,status,notes,zone,table_ids,created_at,arrived_at,attendance_status'

const VALID_STATUSES = ['pending', 'confirmed', 'cancelled', 'no_show']

// ── GET — list with optional filters ──────────────────────
export async function GET(req: NextRequest) {
  const { role, denied } = await authorize('admin', 'viewer')
  if (denied) return denied

  const { searchParams } = new URL(req.url)
  const date     = searchParams.get('date')
  const dateFrom = searchParams.get('dateFrom')
  const dateTo   = searchParams.get('dateTo')
  const status   = searchParams.get('status')
  const zone     = searchParams.get('zone')
  // Strip PostgREST filter syntax so the term cannot add conditions of its own.
  const search   = searchParams.get('search')?.replace(/[,()]/g, '')

  let query = svcClient().from('reservations').select(role === 'admin' ? '*' : VIEWER_COLUMNS)

  if (date)     query = query.eq('date', date)
  if (dateFrom) query = query.gte('date', dateFrom)
  if (dateTo)   query = query.lte('date', dateTo)
  if (status)   query = query.eq('status', status)
  if (zone)     query = query.eq('zone', zone)
  if (search)   query = query.or(`name.ilike.%${search}%,phone.ilike.%${search}%`)

  const { data, error } = await query
    .order('date', { ascending: false })
    .order('time', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ reservations: data })
}

// ── POST — create reservation ──────────────────────────────
export async function POST(req: NextRequest) {
  const { denied } = await authorize('admin')
  if (denied) return denied

  const body = await req.json()
  if (!body.name || !body.phone || !body.date || !body.time || !body.party_size) {
    return NextResponse.json({ error: 'Faltan campos requeridos: name, phone, date, time, party_size' }, { status: 400 })
  }

  const payload = {
    name:         body.name,
    email:        body.email      || null,
    phone:        body.phone,
    date:         body.date,
    time:         body.time,
    party_size:   String(body.party_size),
    status:       VALID_STATUSES.includes(body.status) ? body.status : 'pending',
    notes:        body.notes      || null,
    zone:         body.zone       || null,
    table_ids:    body.table_ids  ? expandTableIds(body.table_ids) : null,
    source:       body.source     || 'web_form',
    confirmed_at: body.status === 'confirmed' ? new Date().toISOString() : null,
  }

  const { data, error } = await svcClient()
    .from('reservations')
    .insert(payload)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ reservation: data }, { status: 201 })
}

// ── Viewer: mark / unmark "no show" ────────────────────────
function todayCR() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Costa_Rica' })
}

async function viewerAttendance(id: string, status: unknown) {
  if (status !== 'no_show' && status !== 'confirmed') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const from = status === 'no_show' ? 'confirmed' : 'no_show'

  const { data: current, error: readError } = await svcClient()
    .from('reservations').select('status,date').eq('id', id).single()
  if (readError || !current) {
    return NextResponse.json({ error: 'Reserva no encontrada' }, { status: 404 })
  }
  if (current.status !== from) {
    return NextResponse.json({ error: 'Estado inválido para esta acción' }, { status: 409 })
  }
  // A future booking cannot have been a no-show yet.
  if (status === 'no_show' && current.date > todayCR()) {
    return NextResponse.json({ error: 'No se puede marcar una reserva futura' }, { status: 400 })
  }

  const { error } = await svcClient()
    .from('reservations')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('status', from)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

// ── Admin and viewer: move a confirmed reservation ─────────
// Changes zone and tables only. No guest notification fires from here.
async function changeTables(id: string, requested: unknown) {
  const change = parseTableChange(requested)
  if (!change) return NextResponse.json({ error: 'Mesas inválidas' }, { status: 400 })

  const { data: current, error: readError } = await svcClient()
    .from('reservations').select('status,date,time').eq('id', id).single()
  if (readError || !current) {
    return NextResponse.json({ error: 'Reserva no encontrada' }, { status: 404 })
  }
  if (current.status !== 'confirmed') {
    return NextResponse.json({ error: 'Solo se puede cambiar la mesa de una reserva confirmada' }, { status: 409 })
  }

  const { data: others, error: othersError } = await svcClient()
    .from('reservations').select('time,table_ids')
    .eq('date', current.date).eq('status', 'confirmed').neq('id', id)
  if (othersError) return NextResponse.json({ error: othersError.message }, { status: 500 })

  const taken = conflictingTables(change.tableIds, current.time, others ?? [])
  if (taken.length) {
    return NextResponse.json({ error: `Mesa ocupada a esa hora: ${taken.join(', ')}` }, { status: 409 })
  }

  const patch: Record<string, unknown> = {
    table_ids: change.tableIds.length ? change.tableIds : null,
    updated_at: new Date().toISOString(),
  }
  // Keep the zone the guest asked for while the party has no table.
  if (change.zone) patch.zone = change.zone

  const { error } = await svcClient().from('reservations').update(patch).eq('id', id).eq('status', 'confirmed')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

// ── Admin and viewer: mark / unmark arrival ────────────────
// No guest notification. On a «No se presentó» it also restores the booking.
async function markArrival(id: string, arrived: boolean) {
  const { data: current, error: readError } = await svcClient()
    .from('reservations').select('date').eq('id', id).single()
  if (readError || !current) {
    return NextResponse.json({ error: 'Reserva no encontrada' }, { status: 404 })
  }
  if (arrived && current.date > todayCR()) {
    return NextResponse.json({ error: 'No se puede marcar una reserva futura' }, { status: 400 })
  }

  const now = new Date().toISOString()
  const query = svcClient().from('reservations')
    .update(arrived
      ? { status: 'confirmed', arrived_at: now, updated_at: now }
      : { arrived_at: null, updated_at: now })
    .eq('id', id)
  const { error } = await (arrived
    ? query.in('status', ['confirmed', 'no_show'])
    : query.eq('status', 'confirmed'))
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

// ── PATCH — update status or full fields ───────────────────
export async function PATCH(req: NextRequest) {
  const { role, denied } = await authorize('admin', 'viewer')
  if (denied) return denied

  const body = await req.json()
  const { id } = body
  if (!id || typeof id !== 'string') {
    return NextResponse.json({ error: 'ID requerido' }, { status: 400 })
  }

  if (body.action === 'change_tables') return changeTables(id, body.table_ids)
  if (body.action === 'arrived') return markArrival(id, body.arrived !== false)

  // Besides tables and arrivals (above), floor staff (viewer) may only flag
  // attendance: confirmed <-> no_show. No guest notification fires from here.
  if (role === 'viewer') return viewerAttendance(id, body.status)

  // El cliente confirmó por teléfono o WhatsApp en vez de usar el enlace. No avisa a nadie.
  if (body.action === 'attendance_confirmed') {
    const now = new Date().toISOString()
    const { error } = await svcClient().from('reservations')
      .update({ attendance_status: 'confirmed', attendance_responded_at: now, updated_at: now })
      .eq('id', id).eq('status', 'confirmed')
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  // Anota lo que consumió la mesa (ROI de anuncios). No cambia el estado ni avisa al cliente.
  if (body.action === 'bill') {
    const bill = parseBill(body.amount, body.currency)
    if (!bill) return NextResponse.json({ error: 'Monto inválido' }, { status: 400 })
    const { error } = await svcClient().from('reservations')
      .update({ ...bill, updated_at: new Date().toISOString() })
      .eq('id', id).eq('status', 'confirmed')
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  // Full update (when name is present)
  if (body.name !== undefined) {
    const patch: Record<string, unknown> = {
      name:       body.name,
      email:      body.email      || null,
      phone:      body.phone,
      date:       body.date,
      time:       body.time,
      party_size: String(body.party_size),
      notes:      body.notes      || null,
      zone:       body.zone       || null,
      table_ids:  body.table_ids  ? expandTableIds(body.table_ids) : null,
      source:     body.source     || 'web_form',
      updated_at: new Date().toISOString(),
    }
    if (body.status && VALID_STATUSES.includes(body.status)) {
      patch.status = body.status
      if (body.status === 'confirmed') patch.confirmed_at = new Date().toISOString()
    }
    const { error } = await svcClient().from('reservations').update(patch).eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  // Reschedule-request action — fires webhook without changing status
  if (body.action === 'reschedule_requested') {
    const webhookUrl = process.env.NEXT_PUBLIC_N8N_WEBHOOK_URL
    if (webhookUrl) {
      try {
        const { data: resData } = await svcClient()
          .from('reservations').select('*').eq('id', id).single()
        if (resData) {
          await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ event: 'reschedule_requested', ...resData }),
          })
        }
      } catch (e) {
        console.error('[webhook] Reschedule notification failed:', e)
      }
    }
    return NextResponse.json({ success: true })
  }

  // Status-only update (also accepts zone + table_ids for the confirmation flow)
  const { status, zone, table_ids } = body
  if (!status || !VALID_STATUSES.includes(status)) {
    return NextResponse.json({ error: 'Status inválido' }, { status: 400 })
  }
  const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() }
  if (status === 'confirmed') patch.confirmed_at = new Date().toISOString()
  if (zone      !== undefined) patch.zone      = zone
  if (table_ids !== undefined) patch.table_ids = expandTableIds(table_ids)

  const { error } = await svcClient().from('reservations').update(patch).eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Fire webhook when a reservation is confirmed
  if (status === 'confirmed') {
    const webhookUrl = process.env.NEXT_PUBLIC_N8N_WEBHOOK_URL
    if (webhookUrl) {
      try {
        const { data: resData } = await svcClient()
          .from('reservations').select('*').eq('id', id).single()
        if (resData) {
          await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ event: 'reservation_confirmed', ...resData }),
          })
        }
      } catch (e) {
        console.error('[webhook] Confirmation notification failed:', e)
      }
    }
  }

  return NextResponse.json({ success: true })
}

// ── DELETE — remove reservation ────────────────────────────
export async function DELETE(req: NextRequest) {
  const { denied } = await authorize('admin')
  if (denied) return denied

  const id = new URL(req.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'ID requerido' }, { status: 400 })

  const { error } = await svcClient().from('reservations').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
