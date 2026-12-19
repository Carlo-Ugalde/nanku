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
    doneChangeTitle: 'Thanks for letting us know',
    doneChange: 'Please message us on WhatsApp and we will help you right away, so we can offer your table to another guest if needed.',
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
    doneChangeTitle: 'Gracias por avisarnos',
    doneChange: 'Escríbenos por WhatsApp y te ayudamos de inmediato, así podemos ofrecer tu mesa a otra persona si hace falta.',
    whatsapp: 'WhatsApp +506 2479-0707',
    closedTitle: 'Esta reserva ya no se puede confirmar aquí',
    closed: 'El enlace ya no es válido o la reserva no está activa. Escríbenos por WhatsApp y te ayudamos.',
    error: 'Algo salió mal. Intenta de nuevo o escríbenos por WhatsApp.',
    change_answer: 'Cambiar mi respuesta',
  },
} as const
