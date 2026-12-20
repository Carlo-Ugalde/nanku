import type { Metadata } from 'next'
import { createClient } from '@supabase/supabase-js'
import { canRespond, isUuid, parseLang } from '@/lib/attendance'
import { todayCR } from '@/lib/reservations'
import AttendanceClient from './AttendanceClient'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Confirm your reservation', robots: { index: false, follow: false } }

export default async function ConfirmAttendancePage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { lang?: string }
}) {
  const lang = parseLang(searchParams.lang)

  // Preview for testing the email/page: fixed sample data, reads and writes nothing.
  if (params.id === 'demo') {
    return (
      <AttendanceClient
        id="demo"
        lang={lang}
        open
        demo
        reservation={{ firstName: 'Alex', date: '2026-12-24', time: '7:00 PM', partySize: '4', answer: null, note: null }}
      />
    )
  }

  let reservation: {
    name: string; date: string; time: string; party_size: string
    attendance_status: string | null; attendance_note: string | null; status: string
  } | null = null
  if (isUuid(params.id)) {
    const { data } = await createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } },
    )
      .from('reservations')
      .select('name, date, time, party_size, status, attendance_status, attendance_note')
      .eq('id', params.id)
      .maybeSingle()
    reservation = data
  }

  const open = !!reservation && canRespond(reservation, todayCR())

  return (
    <AttendanceClient
      id={params.id}
      lang={lang}
      open={open}
      reservation={open && reservation ? {
        firstName: String(reservation.name).trim().split(/\s+/)[0],
        date: reservation.date,
        time: reservation.time,
        partySize: reservation.party_size,
        answer: reservation.attendance_status as 'confirmed' | 'needs_change' | null,
        note: reservation.attendance_note,
      } : null}
    />
  )
}
