const KEYBOARD_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
const REPEATED_CHAR = /(.)\1{3,}/u
const LETTER_REGEX = /\p{L}/gu
const LATIN_WORD_REGEX = /[a-zA-Z]{5,}/g
const FIVE_CONSONANTS = /[bcdfghjklmnpqrstvwxz]{5,}/i
const RARE_CLUSTER = /[bcdfghjkmnpqvwxz][fvwxz][bcdfghjklmnpqrstvwxz]/i
const LATIN_VOWEL = /[aeiouy]/i

function hasKeyboardMash(lower: string): boolean {
  for (const row of KEYBOARD_ROWS) {
    for (let i = 0; i <= row.length - 5; i++) {
      const seq = row.slice(i, i + 5)
      const rev = seq.split('').reverse().join('')
      if (lower.includes(seq) || lower.includes(rev)) return true
    }
  }
  return false
}

/**
 * Checks that user-entered text is meaningful rather than punctuation spam (e.g. "......."),
 * repeated characters (e.g. "aaaaa"), or random Latin keyboard mashing (e.g. "dhiehfwamk").
 * Supports English, Roman Urdu, and Urdu/Arabic script.
 */
export function isMeaningfulText(raw: string, { allowEmpty = false } = {}): boolean {
  const value = raw.trim()
  if (!value) return allowEmpty

  if (REPEATED_CHAR.test(value)) return false

  const letters = value.match(LETTER_REGEX) ?? []
  if (letters.length < 2) return false

  const lower = value.toLowerCase()
  if (hasKeyboardMash(lower)) return false

  const latinWords = value.match(LATIN_WORD_REGEX) ?? []
  for (const word of latinWords) {
    if (FIVE_CONSONANTS.test(word) || RARE_CLUSTER.test(word)) return false
    if (word.length >= 6 && !LATIN_VOWEL.test(word)) return false
  }

  return true
}
