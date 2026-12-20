'use client'

import { useState } from 'react'
import {
  CHANGE_REASONS, COPY, NOTE_MAX_LENGTH, buildChangeNote, formatDateLong,
  type AttendanceResponse, type ChangeReason, type Lang,
} from '@/lib/attendance'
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
    note: string | null
  } | null
}

const WHATSAPP = 'https://wa.me/50624790707'
const REASON_KEYS = Object.keys(CHANGE_REASONS) as ChangeReason[]

// Defined at module level on purpose: a component declared inside another one is a
// new type on every render, which would remount the form (and drop focus) on each keystroke.
function Shell({ lang, demo, children }: { lang: Lang; demo: boolean; children: React.ReactNode }) {
  return (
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
}

function WhatsAppLink({ label }: { label: string }) {
  return (
    <a
      href={WHATSAPP}
      className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#25D366] hover:bg-[#1ebe5a] text-white rounded-xl font-medium transition text-sm"
    >
      {label}
    </a>
  )
}

export default function AttendanceClient({ id, lang, open, demo = false, reservation }: Props) {
  const t = COPY[lang]
  const [answer, setAnswer] = useState<AttendanceResponse | null>(reservation?.answer ?? null)
  const [savedNote, setSavedNote] = useState<string | null>(reservation?.note ?? null)
  const [saving, setSaving] = useState<AttendanceResponse | null>(null)
  const [failed, setFailed] = useState(false)
  const [editing, setEditing] = useState(false)
  const [asking, setAsking] = useState(false) // the "what do you need to change?" step
  const [reason, setReason] = useState<ChangeReason | null>(null)
  const [text, setText] = useState('')

  async function send(response: AttendanceResponse) {
    setSaving(response)
    setFailed(false)
    const note = response === 'needs_change' ? buildChangeNote(reason, text) : null
    if (demo) { // preview: show the result screen, save nothing
      setAnswer(response)
      setSavedNote(note)
      setEditing(false)
      setAsking(false)
      setSaving(null)
      return
    }
    try {
      const res = await fetch(`/api/attendance/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(response === 'needs_change' ? { response, reason, note: text } : { response }),
      })
      if (!res.ok) throw new Error(String(res.status))
      setAnswer(response)
      setSavedNote(note)
      setEditing(false)
      setAsking(false)
    } catch {
      setFailed(true)
    } finally {
      setSaving(null)
    }
  }

  if (!open || !reservation) {
    return (
      <Shell lang={lang} demo={demo}>
        <div className="bg-zinc-900 rounded-2xl p-8 border border-zinc-800 text-center">
          <h2 className="text-white text-lg font-semibold mb-2">{t.closedTitle}</h2>
          <p className="text-zinc-400 text-sm mb-6">{t.closed}</p>
          <WhatsAppLink label={t.whatsapp} />
        </div>
      </Shell>
    )
  }

  const when = `${formatDateLong(reservation.date, lang)} · ${formatTimeCR(reservation.time)}`

  if (answer && !editing) {
    const yes = answer === 'confirmed'
    return (
      <Shell lang={lang} demo={demo}>
        <div className="bg-zinc-900 rounded-2xl p-8 border border-zinc-800 text-center">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5 border ${yes ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-amber-500/10 border-amber-500/20 text-amber-400'}`}>
            <span className="text-3xl">{yes ? '✓' : '✎'}</span>
          </div>
          <h2 className="text-white text-xl font-semibold mb-2">{yes ? t.doneYesTitle : t.doneChangeTitle}</h2>
          <p className="text-zinc-400 text-sm mb-6">{yes ? t.doneYes(when) : t.doneChange}</p>
          {!yes && savedNote && (
            <div className="mb-6 rounded-xl bg-zinc-800/60 px-4 py-3 text-left">
              <p className="text-zinc-500 text-xs mb-1">{t.yourMessage}</p>
              <p className="text-zinc-200 text-sm whitespace-pre-wrap break-words">{savedNote}</p>
            </div>
          )}
          {!yes && <div className="mb-4"><WhatsAppLink label={t.whatsapp} /></div>}
          <button
            onClick={() => { setEditing(true); setAsking(false) }}
            className="text-xs text-zinc-500 underline underline-offset-4"
          >
            {t.change_answer}
          </button>
        </div>
      </Shell>
    )
  }

  if (asking) {
    const canSend = reason !== null || text.trim().length >= 3
    return (
      <Shell lang={lang} demo={demo}>
        <div className="bg-zinc-900 rounded-2xl border border-zinc-800 overflow-hidden">
          <div className="px-6 pt-6 pb-4 border-b border-zinc-800">
            <h2 className="text-white text-lg font-semibold">{t.changeTitle}</h2>
            <p className="text-zinc-400 text-sm leading-relaxed mt-2">{t.changeIntro}</p>
            <p className="text-zinc-500 text-xs mt-3 capitalize">{when} · {t.party(reservation.partySize)}</p>
          </div>

          <div className="px-6 py-5 space-y-3">
            <div className="space-y-2" role="radiogroup" aria-label={t.changeTitle}>
              {REASON_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={reason === key}
                  disabled={saving !== null}
                  onClick={() => setReason(reason === key ? null : key)}
                  className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition ${reason === key ? 'border-[#E8751A] bg-[#E8751A]/10 text-white' : 'border-zinc-700 hover:border-zinc-500 text-zinc-200'}`}
                >
                  {t.reasons[key]}
                </button>
              ))}
            </div>

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, NOTE_MAX_LENGTH))}
              maxLength={NOTE_MAX_LENGTH}
              rows={3}
              placeholder={t.notePlaceholder}
              disabled={saving !== null}
              className="w-full rounded-xl bg-zinc-800 border border-zinc-700 focus:border-[#E8751A] outline-none px-4 py-3 text-sm text-white placeholder:text-zinc-500 resize-none"
            />

            <button
              disabled={saving !== null || !canSend}
              onClick={() => send('needs_change')}
              className="w-full py-3 rounded-xl bg-[#E8751A] hover:bg-[#d1670f] disabled:opacity-50 text-white font-semibold transition"
            >
              {saving === 'needs_change' ? t.sending : t.send}
            </button>
            <button
              disabled={saving !== null}
              onClick={() => { setAsking(false); setFailed(false) }}
              className="w-full text-xs text-zinc-500 underline underline-offset-4 pt-1"
            >
              {t.back}
            </button>
            {failed && <p className="text-red-400 text-xs text-center">{t.error}</p>}
          </div>
        </div>
      </Shell>
    )
  }

  return (
    <Shell lang={lang} demo={demo}>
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
            onClick={() => { setAsking(true); setFailed(false) }}
            className="w-full py-3 rounded-xl border border-zinc-700 hover:border-zinc-500 disabled:opacity-60 text-zinc-200 font-medium transition"
          >
            {t.change}
          </button>
          {failed && <p className="text-red-400 text-xs text-center">{t.error}</p>}
        </div>
      </div>
    </Shell>
  )
}
