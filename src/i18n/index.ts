import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en.json'
import es from './es.json'

const savedLang = localStorage.getItem('pulse-lang') ?? 'en'

i18n
  .use(initReactI18next) // connects i18next with React
  .init({
    resources: {
      en: { translation: en },
      es: { translation: es },
    },
    lng: savedLang,     // restore saved language, default English
    fallbackLng: 'en',  // if a key is missing in Spanish, fall back to English
    interpolation: {
      escapeValue: false, // React already escapes strings, no need to do it twice
    },
  })

i18n.on('languageChanged', (lng) => {
  // A full localStorage must not throw here (would surface as an uncaught
  // error on language change). Persisting the language is best-effort.
  try { localStorage.setItem('pulse-lang', lng) } catch { /* quota full — ignore */ }
})

export default i18n
