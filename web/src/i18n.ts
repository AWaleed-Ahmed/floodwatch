import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'

const KEY = 'floodwatch.lang'
let saved = 'en'
try {
  saved = localStorage.getItem(KEY) ?? 'en'
} catch {
  /* ignore */
}

/*
 * Only English ships in the main bundle. The Urdu strings are a separate chunk,
 * fetched the first time Urdu is needed (or when the user points at the switch).
 */
i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

let urduLoad: Promise<void> | null = null

/** Loads the Urdu strings once; later calls reuse the same request. */
export const loadUrdu = (): Promise<void> => {
  if (i18n.hasResourceBundle('ur', 'translation')) return Promise.resolve()
  urduLoad ??= import('./locales/ur.json').then(
    (module) => {
      i18n.addResourceBundle('ur', 'translation', module.default, true, true)
    },
    (error: unknown) => {
      urduLoad = null
      throw error
    },
  )
  return urduLoad
}

// Urdu is written right-to-left: flip the whole page layout.
const applyDirection = (lng: string) => {
  document.documentElement.lang = lng
  document.documentElement.dir = lng === 'ur' ? 'rtl' : 'ltr'
}
applyDirection(i18n.language)
i18n.on('languageChanged', (lng: string) => {
  applyDirection(lng)
  try {
    localStorage.setItem(KEY, lng)
  } catch {
    /* ignore */
  }
})

/**
 * Settles once the saved language is ready to show. main.tsx waits for it before
 * the first render, so someone who chose Urdu never sees English first.
 */
export const i18nReady: Promise<void> =
  saved === 'ur'
    ? loadUrdu()
        .then(() => i18n.changeLanguage('ur'))
        .then(
          () => undefined,
          () => undefined,
        )
    : Promise.resolve()

export default i18n
