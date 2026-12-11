export function deriveLocale(lang: string): string {
  return lang.startsWith('es') ? 'es-ES' : 'en-GB'
}

export function formatSessionDate(date: Date, locale: string): string {
  return date.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function formatSessionTime(date: Date, locale: string): string {
  return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
}
