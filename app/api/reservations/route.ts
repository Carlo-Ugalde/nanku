import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { isClosedDate, isSlotClosed } from '@/lib/closed-days'
import { runAutoAccept, isAutoAcceptEnabled } from '@/lib/auto-accept'
import { normalizePhoneCode } from '@/lib/country-codes'
import { AD_COOKIE, adColumns } from '@/lib/ads-attribution'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, email, phone_code, phone, date, time, party_size, notes } = body

    // Basic validation
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return NextResponse.json({ error: 'Full name is required.' }, { status: 400 })
    }
    if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'A valid email address is required.' }, { status: 400 })
    }
    if (!phone || typeof phone !== 'string' || phone.trim().length < 5) {
      return NextResponse.json({ error: 'Phone number is required.' }, { status: 400 })
    }
    if (!date || typeof date !== 'string') {
      return NextResponse.json({ error: 'Reservation date is required.' }, { status: 400 })
    }
    // Compare dates in Costa Rica time (UTC-6, no DST) to avoid UTC midnight mismatches
    const crNowDate = new Date(Date.now() - 6 * 60 * 60 * 1000)
    const crTodayDate = crNowDate.toISOString().split('T')[0]
    if (date < crTodayDate) {
      return NextResponse.json({ error: 'Reservation date must be today or in the future.' }, { status: 400 })
    }
    if (isClosedDate(date)) {
      return NextResponse.json({ error: 'We are not taking reservations on that date. Please choose another date.' }, { status: 400 })
    }
    if (!time || typeof time !== 'string') {
      return NextResponse.json({ error: 'Reservation time is required.' }, { status: 400 })
    }
    if (isSlotClosed(date, time)) {
      return NextResponse.json({ error: 'Dinner is fully booked on that date. Please choose a lunch time or another date.' }, { status: 400 })
    }

    // 1-hour advance notice rule — evaluated in Costa Rica time (UTC-6, no DST)
    const crNow = new Date(Date.now() - 6 * 60 * 60 * 1000)
    const crTodayStr = crNow.toISOString().split('T')[0]
    if (date === crTodayStr) {
      const [timePart, ampm] = (time as string).split(' ')
      const [hStr, mStr] = timePart.split(':')
      let slotHour = parseInt(hStr)
      const slotMin = parseInt(mStr) || 0
      if (ampm === 'PM' && slotHour !== 12) slotHour += 12
      if (ampm === 'AM' && slotHour === 12) slotHour = 0
      const crTotalMin  = crNow.getUTCHours() * 60 + crNow.getUTCMinutes()
      const slotTotalMin = slotHour * 60 + slotMin
      if (slotTotalMin < crTotalMin + 60) {
        return NextResponse.json(
          { error: 'Reservations require at least 1 hour advance notice.' },
          { status: 400 }
        )
      }
    }

    if (!party_size || typeof party_size !== 'string') {
      return NextResponse.json({ error: 'Party size is required.' }, { status: 400 })
    }

    // Country code: store only '+<1-4 digits>' (n8n builds the WhatsApp number as phone_code + phone).
    // Missing -> Costa Rica (the form default); legacy '+1-CA' is cleaned to '+1'; anything else -> 400.
    const phoneCode = phone_code == null || phone_code === '' ? '+506' : normalizePhoneCode(phone_code)
    if (!phoneCode) {
      return NextResponse.json({ error: 'A valid country code is required.' }, { status: 400 })
    }

    // Use service role to bypass RLS for inserts
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } }
    )

    const { error } = await supabase.from('reservations').insert({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone_code: phoneCode,
      phone: phone.trim(),
      date,
      time,
      party_size,
      notes: notes?.trim() || null,
      status: 'pending',
      ...adColumns(request.cookies.get(AD_COOKIE)?.value),
    })

    if (error) {
      console.error('Supabase insert error:', error)
      return NextResponse.json({ error: 'Failed to save reservation. Please try again.' }, { status: 500 })
    }

    // Auto-accept right away (picks tables, fires the confirmation webhook, alerts Telegram).
    // Never let it fail or slow down the customer's booking: on any problem the row simply
    // stays `pending` and the scheduled sweep / the admin picks it up.
    if (isAutoAcceptEnabled()) {
      try {
        await Promise.race([
          runAutoAccept(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('auto-accept timeout')), 8000)),
        ])
      } catch (e) {
        console.error('Auto-accept after insert failed:', e)
      }
    }

    // Otherwise the admin fires the webhook later, when confirming + assigning a table
    return NextResponse.json({ success: true }, { status: 201 })
  } catch (err) {
    console.error('Reservation API error:', err)
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 })
  }
}
