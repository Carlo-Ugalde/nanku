// Attendance confirmation ("are you still coming?") — pure helpers, no I/O.

export type Lang = 'en' | 'es'
export type AttendanceResponse = 'confirmed' | 'needs_change'

// Nanku policy: a table is held for 15 minutes past the reservation time,
// after that the reservation is lost. Guests must arrive on time.
export const ARRIVAL_GRACE_MINUTES = 15

// The confirmation campaign is only for the busy holiday dates.
export const ATTENDANCE_DATES = ['2026-12-24', '2026-12-25', '2026-12-31'] as const

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value)
}

export function parseResponse(value: unknown): AttendanceResponse | null {
  return value === 'confirmed' || value === 'needs_change' ? value : null
}

export function parseLang(value: unknown): Lang {
  return value === 'es' ? 'es' : 'en'
}

// What the guest needs when they answer "I need to change or cancel".
// Labels are stored in English so staff read the same text whatever the guest's language.
export const CHANGE_REASONS = {
  time: 'Different time',
  guests: 'Different number of guests',
  date: 'Different day',
  cancel: 'Cancel',
} as const
export type ChangeReason = keyof typeof CHANGE_REASONS

export const NOTE_MAX_LENGTH = 500

export function parseReason(value: unknown): ChangeReason | null {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(CHANGE_REASONS, value)
    ? (value as ChangeReason)
    : null
}

// Free text from a stranger: keep it plain (no control characters), trimmed and short.
export function parseNote(value: unknown): string | null {
  if (typeof value !== 'string') return null
  // eslint-disable-next-line no-control-regex
  const clean = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/[ \t]+/g, ' ').trim()
  return clean ? clean.slice(0, NOTE_MAX_LENGTH) : null
}

// "Different time: we'd like 8:00 PM" · "Cancel" · "We'd like 8:00 PM" · null
export function buildChangeNote(reason: unknown, note: unknown): string | null {
  const r = parseReason(reason)
  const text = parseNote(note)
  const label = r ? CHANGE_REASONS[r] : null
  const joined = label && text ? `${label}: ${text}` : label ?? text
  return joined ? joined.slice(0, NOTE_MAX_LENGTH) : null
}

// Only a still-active confirmed reservation, today or later, on a campaign date.
export function canRespond(r: { status: string; date: string }, today: string): boolean {
  return r.status === 'confirmed' && r.date >= today && (ATTENDANCE_DATES as readonly string[]).includes(r.date)
}

export function formatDateLong(date: string, lang: Lang): string {
  const [y, m, d] = date.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.toLocaleDateString(lang === 'es' ? 'es-CR' : 'en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
  })
}

// What the panel shows on top of a confirmed reservation. It is derived, never stored in
// `status`: the guest's link and the table availability both require 'confirmed'.
export type AttendanceFlag = 'awaiting' | 'change'

export function attendanceFlag(
  r: { status: string; date: string; attendance_status?: string | null },
  today: string,
): AttendanceFlag | null {
  if (!canRespond(r, today)) return null
  if (r.attendance_status === 'needs_change') return 'change'
  return r.attendance_status ? null : 'awaiting'
}

export const COPY = {
  en: {
    title: 'Please confirm your reservation',
    hello: (name: string) => `Hi ${name}!`,
    intro: 'This is one of our busiest weeks, so we want to be sure your table is ready for you.',
    party: (n: string) => `${n} ${n === '1' ? 'guest' : 'guests'}`,
    policyTitle: 'Arrival policy',
    policy: `We hold your table for ${ARRIVAL_GRACE_MINUTES} minutes after your reservation time. After that the reservation is lost, so please arrive on time.`,
    yes: "Yes, we'll be there",
    change: 'I need to change or cancel',
    sending: 'Saving…',
    doneYesTitle: 'See you soon!',
    doneYes: (when: string) => `Your table is confirmed for ${when}. Remember: ${ARRIVAL_GRACE_MINUTES} minutes of tolerance, please arrive on time.`,
    changeTitle: 'What do you need to change?',
    changeIntro: 'Choose one and tell us more if you like. We will get back to you.',
    reasons: { time: 'A different time', guests: 'A different number of guests', date: 'A different day', cancel: 'Cancel my reservation' },
    notePlaceholder: 'Anything we should know? (e.g. we would like 8:00 PM)',
    send: 'Send',
    back: 'Back',
    yourMessage: 'Your message',
    doneChangeTitle: 'Thanks for letting us know',
    doneChange: 'We received your request and will get back to you soon. If it is urgent, message us on WhatsApp, so we can also offer your table to another guest if needed.',
    whatsapp: 'WhatsApp +506 2479-0707',
    closedTitle: 'This reservation can no longer be confirmed here',
    closed: 'The link is no longer valid or the reservation is not active. Message us on WhatsApp and we will help you.',
    error: 'Something went wrong. Please try again or message us on WhatsApp.',
    change_answer: 'Change my answer',
  },
  es: {
    title: 'Por favor confirma tu reserva',
    hello: (name: string) => `¡Hola ${name}!`,
    intro: 'Esta es una de nuestras semanas más llenas, así que queremos asegurarnos de que tu mesa esté lista.',
    party: (n: string) => `${n} ${n === '1' ? 'persona' : 'personas'}`,
    policyTitle: 'Política de llegada',
    policy: `Mantenemos tu mesa ${ARRIVAL_GRACE_MINUTES} minutos después de la hora de tu reserva. Pasado ese tiempo la reserva se pierde, así que te pedimos llegar puntual.`,
    yes: 'Sí, vamos a asistir',
    change: 'Necesito cambiar o cancelar',
    sending: 'Guardando…',
    doneYesTitle: '¡Te esperamos!',
    doneYes: (when: string) => `Tu mesa queda confirmada para ${when}. Recuerda: ${ARRIVAL_GRACE_MINUTES} minutos de tolerancia, llega puntual.`,
    changeTitle: '¿Qué necesitas cambiar?',
    changeIntro: 'Elige una opción y cuéntanos más si quieres. Te responderemos.',
    reasons: { time: 'Otra hora', guests: 'Otra cantidad de personas', date: 'Otro día', cancel: 'Cancelar mi reserva' },
    notePlaceholder: '¿Algo que debamos saber? (ej. preferimos las 8:00 PM)',
    send: 'Enviar',
    back: 'Volver',
    yourMessage: 'Tu mensaje',
    doneChangeTitle: 'Gracias por avisarnos',
    doneChange: 'Recibimos tu solicitud y te responderemos pronto. Si es urgente, escríbenos por WhatsApp, así también podemos ofrecer tu mesa a otra persona si hace falta.',
    whatsapp: 'WhatsApp +506 2479-0707',
    closedTitle: 'Esta reserva ya no se puede confirmar aquí',
    closed: 'El enlace ya no es válido o la reserva no está activa. Escríbenos por WhatsApp y te ayudamos.',
    error: 'Algo salió mal. Intenta de nuevo o escríbenos por WhatsApp.',
    change_answer: 'Cambiar mi respuesta',
  },
} as const
