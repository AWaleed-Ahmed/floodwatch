import { flushSync } from 'react-dom'
import i18n, { loadUrdu, loadUrduFontCss } from '../i18n'

const URDU_FONT = '400 1em "Noto Nastaliq Urdu"'
const URDU_SAMPLE = 'اردو سیلاب خطرہ پناہ گاہیں'
/** Longest we hold a switch waiting for the Urdu font; after that we switch anyway. */
const FONT_WAIT_MS = 1500

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

let switching = false

/** Loads the Urdu font files (only the Arabic-script subset the sample needs). */
const loadUrduFont = (): Promise<void> =>
  loadUrduFontCss().then(() =>
    document.fonts?.load(URDU_FONT, URDU_SAMPLE).then(
      () => undefined,
      () => undefined,
    ),
  )

/**
 * Fetches what a language needs before it can be shown: its strings and, for Urdu,
 * the Nastaliq font. Safe to call early (on hover or focus of a language switch) so
 * the switch itself has nothing left to wait for.
 */
export const prepareLanguage = (lang: string): Promise<void> => {
  if (lang !== 'ur') return Promise.resolve()
  return Promise.all([loadUrdu(), loadUrduFont()]).then(() => undefined)
}

/**
 * Switches the whole page to another language without a flash: it first waits for
 * the strings and the font, then swaps the text and the reading direction in one
 * go, cross-fading the old page into the new one where the browser supports view
 * transitions.
 */
export const switchLanguage = async (lang: string): Promise<void> => {
  if (lang === i18n.language || switching) return
  switching = true
  try {
    if (lang === 'ur') {
      await Promise.all([loadUrdu(), Promise.race([loadUrduFont(), wait(FONT_WAIT_MS)])])
    }
    /* languageChanged fires synchronously for loaded strings, so flushSync paints the new language in this call. */
    const apply = () =>
      flushSync(() => {
        void i18n.changeLanguage(lang)
      })
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!reduce && typeof document.startViewTransition === 'function') {
      await document.startViewTransition(apply).finished.catch(() => undefined)
    } else {
      apply()
    }
  } catch {
    /* The Urdu strings could not be fetched (offline): stay on the current language. */
  } finally {
    switching = false
  }
}
