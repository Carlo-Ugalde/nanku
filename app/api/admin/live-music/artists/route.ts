import { NextRequest, NextResponse } from 'next/server'
import { authorize } from '@/lib/auth'
import { createClient as createServiceClient } from '@supabase/supabase-js'

function sc() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )
}

export async function GET() {
  const { denied } = await authorize('admin')
  if (denied) return denied
  const { data, error } = await sc().from('artists').select('*').order('sort_order')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ artists: data })
}

export async function POST(request: NextRequest) {
  const { denied } = await authorize('admin')
  if (denied) return denied
  const body = await request.json()
  const { name, label, photo, bio, bio_es, sort_order, is_active } = body
  if (!name?.trim()) return NextResponse.json({ error: 'Name required' }, { status: 400 })
  if (!photo?.trim()) return NextResponse.json({ error: 'Photo URL required' }, { status: 400 })

  const { data, error } = await sc()
    .from('artists')
    .insert({
      name: name.trim(),
      label: label?.trim() || '',
      photo: photo.trim(),
      bio: bio?.trim() || '',
      bio_es: bio_es?.trim() || '',
      sort_order: sort_order ?? 0,
      is_active: is_active ?? true,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ artist: data })
}

export async function PATCH(request: NextRequest) {
  const { denied } = await authorize('admin')
  if (denied) return denied
  const { id, ...updates } = await request.json()
  if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 })

  const { error } = await sc()
    .from('artists')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

export async function DELETE(request: NextRequest) {
  const { denied } = await authorize('admin')
  if (denied) return denied
  const { id } = await request.json()
  if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 })

  // artist_id on live_music_schedule uses ON DELETE SET NULL — safe to delete
  const { error } = await sc().from('artists').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
