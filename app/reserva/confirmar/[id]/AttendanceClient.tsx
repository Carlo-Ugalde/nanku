'use client'

import { useState } from 'react'
import { COPY, formatDateLong, type AttendanceResponse, type Lang } from '@/lib/attendance'
import { formatTimeCR } from '@/lib/reservations'

interface Props {
  id: string
  lang: Lang
  open: boolean
  demo?: boolean
  reservation: {
    firstName: string
    date: string
    time: string
    partySize: string
    answer: AttendanceResponse | null
  } | null
}

const WHATSAPP = 'https://wa.me/50624790707'

export default function AttendanceClient({ id, lang, open, demo = false, reservation }: Props) {
  const t = COPY[lang]
  const [answer, setAnswer] = useState<AttendanceResponse | null>(reservation?.answer ?? null)
  const [saving, setSaving] = useState<AttendanceResponse | null>(null)
  const [failed, setFailed] = useState(false)
  const [editing, setEditing] = useState(false)

  async function send(response: AttendanceResponse) {
    setSaving(response)
    setFailed(false)
    if (demo) { // preview: show the result screen, save nothing
      setAnswer(response)
      setEditing(false)
      setSaving(null)
      return
    }
    try {
      const res = await fetch(`/api/attendance/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ response }),
      })
      if (!res.ok) throw new Error(String(res.status))
      setAnswer(response)
      setEditing(false)
    } catch {
      setFailed(true)
    } finally {
      setSaving(null)
    }
  }

  const Shell = ({ children }: { children: React.ReactNode }) => (
    <div className="min-h-screen bg-[#1A1A1A] flex items-center justify-center p-4">
      <div className="max-w-sm w-full">
        <div className="text-center mb-8">
          <h1 className="text-white font-serif text-3xl font-bold tracking-wide">Nanku</h1>
          <p className="text-zinc-500 text-sm mt-1">Restaurant & Lounge</p>
        </div>
        {demo && (
          <p className="text-center text-xs text-amber-400 mb-3">
            {lang === 'es' ? 'Vista previa: no se guarda nada.' : 'Preview: nothing is saved.'}
          </p>
        )}
        {children}
      </div>
    </div>
  )

  const WhatsAppLink = () => (
    <a
      href={WHATSAPP}
      className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#25D366] hover:bg-[#1ebe5a] text-white rounded-xl font-medium transition text-sm"
    >
      {t.whatsapp}
    </a>
  )

  if (!open || !reservation) {
    return (
      <Shell>
        <div className="bg-zinc-900 rounded-2xl p-8 border border-zinc-800 text-center">
          <h2 className="text-white text-lg font-semibold mb-2">{t.closedTitle}</h2>
          <p className="text-zinc-400 text-sm mb-6">{t.closed}</p>
          <WhatsAppLink />
        </div>
      </Shell>
    )
  }

  const when = `${formatDateLong(reservation.date, lang)} · ${formatTimeCR(reservation.time)}`

  if (answer && !editing) {
    const yes = answer === 'confirmed'
    return (
      <Shell>
        <div className="bg-zinc-900 rounded-2xl p-8 border border-zinc-800 text-center">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5 border ${yes ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-amber-500/10 border-amber-500/20 text-amber-400'}`}>
            <span className="text-3xl">{yes ? '✓' : '✎'}</span>
          </div>
          <h2 className="text-white text-xl font-semibold mb-2">{yes ? t.doneYesTitle : t.doneChangeTitle}</h2>
          <p className="text-zinc-400 text-sm mb-6">{yes ? t.doneYes(when) : t.doneChange}</p>
          {!yes && <div className="mb-4"><WhatsAppLink /></div>}
          <button onClick={() => setEditing(true)} className="text-xs text-zinc-500 underline underline-offset-4">
            {t.change_answer}
          </button>
        </div>
      </Shell>
    )
  }

  return (
    <Shell>
      <div className="bg-zinc-900 rounded-2xl border border-zinc-800 overflow-hidden">
        <div className="px-6 pt-6 pb-5 border-b border-zinc-800">
          <h2 className="text-white text-lg font-semibold">{t.title}</h2>
          <p className="text-zinc-400 text-sm leading-relaxed mt-2">
            {t.hello(reservation.firstName)} {t.intro}
          </p>
          <div className="mt-4 rounded-xl bg-zinc-800/60 px-4 py-3">
            <p className="text-zinc-300 text-sm capitalize">{formatDateLong(reservation.date, lang)}</p>
            <p className="text-[#E8751A] text-2xl font-bold mt-0.5">{formatTimeCR(reservation.time)}</p>
            <p className="text-zinc-500 text-xs mt-1">{t.party(reservation.partySize)}</p>
          </div>
        </div>

        <div className="px-6 py-4 border-b border-zinc-800">
          <p className="text-[#E8751A] text-xs font-semibold uppercase tracking-wide">{t.policyTitle}</p>
          <p className="text-zinc-400 text-sm leading-relaxed mt-1">{t.policy}</p>
        </div>

        <div className="px-6 py-5 space-y-3">
          <button
            disabled={saving !== null}
            onClick={() => send('confirmed')}
            className="w-full py-3 rounded-xl bg-[#E8751A] hover:bg-[#d1670f] disabled:opacity-60 text-white font-semibold transition"
          >
            {saving === 'confirmed' ? t.sending : t.yes}
          </button>
          <button
            disabled={saving !== null}
            onClick={() => send('needs_change')}
            className="w-full py-3 rounded-xl border border-zinc-700 hover:border-zinc-500 disabled:opacity-60 text-zinc-200 font-medium transition"
          >
            {saving === 'needs_change' ? t.sending : t.change}
          </button>
          {failed && <p className="text-red-400 text-xs text-center">{t.error}</p>}
        </div>
      </div>
    </Shell>
  )
}
