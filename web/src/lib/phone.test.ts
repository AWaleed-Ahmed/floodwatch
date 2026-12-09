import { describe, expect, it } from 'vitest'
import { displayPhone } from './phone'

describe('displayPhone', () => {
  it('returns null when phone is missing, blank, or a non-numeric placeholder', () => {
    expect(displayPhone(null)).toBeNull()
    expect(displayPhone(undefined)).toBeNull()
    expect(displayPhone('')).toBeNull()
    expect(displayPhone('   ')).toBeNull()
    expect(displayPhone('-')).toBeNull()
    expect(displayPhone('--')).toBeNull()
    expect(displayPhone('—')).toBeNull()
    expect(displayPhone('–')).toBeNull()
    expect(displayPhone('N/A')).toBeNull()
  })

  it('returns the trimmed phone number when digits are present', () => {
    expect(displayPhone(' 0300-1234567 ')).toBe('0300-1234567')
    expect(displayPhone('+92 300 0000001')).toBe('+92 300 0000001')
  })
})
