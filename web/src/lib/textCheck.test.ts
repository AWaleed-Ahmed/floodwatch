import { describe, expect, it } from 'vitest'
import { isMeaningfulText } from './textCheck'

describe('isMeaningfulText', () => {
  it('accepts clear English, Roman Urdu, sector names, and Urdu text', () => {
    expect(isMeaningfulText('Water entering ground floor near street 4')).toBe(true)
    expect(isMeaningfulText('Paani ghar mein aa gaya hai, madad chahiye')).toBe(true)
    expect(isMeaningfulText('G-11')).toBe(false) // only 1 letter
    expect(isMeaningfulText('Sector G-11')).toBe(true)
    expect(isMeaningfulText('پانی گھر میں داخل ہو گیا ہے')).toBe(true)
    expect(isMeaningfulText('', { allowEmpty: true })).toBe(true)
  })

  it('rejects punctuation spam, repeated characters, and random keyboard mashing', () => {
    expect(isMeaningfulText('.......')).toBe(false)
    expect(isMeaningfulText('--- !!! ---')).toBe(false)
    expect(isMeaningfulText('aaaaaaa')).toBe(false)
    expect(isMeaningfulText('dhiehfwamk')).toBe(false)
    expect(isMeaningfulText('asdfghjk')).toBe(false)
    expect(isMeaningfulText('qwertyui')).toBe(false)
    expect(isMeaningfulText('bcdfghj')).toBe(false)
  })
})
