import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { buildChangeNote, canRespond, isUuid, parseResponse } from '@/lib/attendance'
import { todayCR } from '@/lib/reservations'

export const dynamic = 'force-dynamic'

function svc() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  )
}

// The reservation id (a random uuid) is the secret in the link. We expose only
// what the guest already knows — never phone, email or notes.
async function load(id: string) {
  const { data } = await svc()
    .from('reservations')
    .select('id, name, date, time, party_size, status, attendance_status, attendance_note')
    .eq('id', id)
    .maybeSingle()
  return data
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!isUuid(params.id)) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const r = await load(params.id)
  if (!r) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  return NextResponse.json({
    name: String(r.name).trim().split(/\s+/)[0],
    date: r.date,
    time: r.time,
    party_size: r.party_size,
    answer: r.attendance_status,
    note: r.attendance_note,
    open: canRespond(r, todayCR()),
  })
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!isUuid(params.id)) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  let body: { response?: unknown; reason?: unknown; note?: unknown } = {}
  try { body = await req.json() } catch { /* handled below */ }
  const response = parseResponse(body.response)
  if (!response) return NextResponse.json({ error: 'invalid_response' }, { status: 400 })

  const r = await load(params.id)
  if (!r) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  if (!canRespond(r, todayCR())) return NextResponse.json({ error: 'closed' }, { status: 409 })

  // The note only exists with "needs_change"; answering "yes" clears an older one.
  const note = response === 'needs_change' ? buildChangeNote(body.reason, body.note) : null

  // Only the attendance columns are written: status, table and time never change here.
  const { error } = await svc()
    .from('reservations')
    .update({
      attendance_status: response,
      attendance_note: note,
      attendance_responded_at: new Date().toISOString(),
    })
    .eq('id', params.id)
    .eq('status', 'confirmed')

  if (error) return NextResponse.json({ error: 'save_failed' }, { status: 500 })
  return NextResponse.json({ ok: true, answer: response, note })
}
